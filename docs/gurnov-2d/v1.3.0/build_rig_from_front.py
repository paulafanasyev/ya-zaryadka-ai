#!/usr/bin/env python3
"""Build a 17-part 2D puppet from the recovered full-body character PNG."""
from __future__ import annotations
import argparse, json
from pathlib import Path
from collections import deque
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageOps
import numpy as np
import cv2

CANVAS=(370,940)
POLYS={
 'head':[(139,12),(250,12),(265,72),(254,128),(240,150),(145,150),(132,105),(130,55)],
 'neck':[(158,111),(247,111),(255,181),(151,181)],
 'torso':[(121,126),(249,126),(267,144),(282,169),(288,205),(280,236),(286,404),(278,438),(92,438),(84,404),(90,236),(82,205),(88,169),(103,144)],
 'armL_upper':[(82,145),(134,145),(161,169),(154,220),(130,294),(112,330),(92,365),(67,390),(36,382),(12,360),(10,318),(25,255),(58,200),(72,178)],
 'armL_fore':[(20,330),(60,317),(94,314),(88,385),(82,434),(61,444),(40,429),(17,396)],
 'armL_hand':[(25,408),(80,411),(86,475),(78,507),(41,505),(17,466)],
 'armR_upper':[(236,145),(288,145),(300,178),(314,230),(328,315),(327,360),(299,372),(272,352),(242,294),(216,220),(209,169)],
 'armR_fore':[(276,312),(340,310),(363,380),(367,431),(338,449),(311,433),(302,382)],
 'armR_hand':[(318,411),(354,410),(364,469),(357,507),(322,505),(309,466)],
 'legL_thigh':[(100,427),(193,427),(191,485),(184,555),(181,631),(164,675),(119,675),(101,646),(96,565)],
 'legR_thigh':[(190,427),(299,427),(302,565),(297,646),(272,678),(220,678),(201,636),(197,555),(192,485)],
 'legL_shin':[(96,618),(181,622),(178,829),(164,862),(111,862),(97,835),(91,730)],
 'legR_shin':[(196,616),(306,612),(309,733),(305,843),(279,869),(215,868),(200,831)],
 'legL_foot':[(72,814),(161,818),(183,851),(185,904),(65,911),(60,877)],
 'legR_foot':[(201,812),(315,809),(332,878),(324,918),(183,909),(184,847)]
}
PIVOTS={
 'body_underlay':[186,430], 'legL_thigh':[150,438], 'legR_thigh':[230,438],
 'torso':[186,430], 'neck':[196,180], 'head':[196,137],
 'armL_upper':[111,181], 'armR_upper':[258,181],
 'armL_fore':[76,333], 'armR_fore':[312,333],
 'armL_hand':[66,425], 'armR_hand':[332,425],
 'legL_shin':[144,645], 'legR_shin':[236,645],
 'legL_foot':[139,842], 'legR_foot':[244,845], 'static_detail':[186,430]
}
PARENTS={
 'body_underlay':'root','legL_thigh':'root','legR_thigh':'root','torso':'root',
 'neck':'torso','head':'neck','armL_upper':'torso','armR_upper':'torso',
 'armL_fore':'armL_upper','armR_fore':'armR_upper','armL_hand':'armL_fore','armR_hand':'armR_fore',
 'legL_shin':'legL_thigh','legR_shin':'legR_thigh','legL_foot':'legL_shin','legR_foot':'legR_shin','static_detail':'root'
}

def flood_background_rgba(im: Image.Image) -> Image.Image:
    """Remove only near-white pixels connected to the image boundary."""
    rgb=np.asarray(im.convert('RGB')); h,w=rgb.shape[:2]
    near=(rgb.min(2)>242) & ((rgb.max(2)-rgb.min(2))<18)
    seen=np.zeros((h,w),dtype=np.uint8); q=deque()
    for x in range(w):
        if near[0,x]: seen[0,x]=1; q.append((x,0))
        if near[h-1,x] and not seen[h-1,x]: seen[h-1,x]=1; q.append((x,h-1))
    for y in range(h):
        if near[y,0] and not seen[y,0]: seen[y,0]=1; q.append((0,y))
        if near[y,w-1] and not seen[y,w-1]: seen[y,w-1]=1; q.append((w-1,y))
    while q:
        x,y=q.popleft()
        for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if 0<=nx<w and 0<=ny<h and near[ny,nx] and not seen[ny,nx]:
                seen[ny,nx]=1; q.append((nx,ny))
    alpha=np.where(seen,0,255).astype(np.uint8)
    alpha=np.asarray(Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(.35)))
    out=im.convert('RGBA'); out.putalpha(Image.fromarray(alpha))
    return out

def normalize_front(source: Path) -> Image.Image:
    src=ImageOps.exif_transpose(Image.open(source)).convert('RGB')
    cut=flood_background_rgba(src); bbox=cut.getchannel('A').getbbox()
    if not bbox: raise ValueError('No character silhouette found after background removal')
    subject=cut.crop(bbox); tw,th=CANVAS
    scale=min((tw-12)/subject.width,(th-24)/subject.height)
    size=(max(1,round(subject.width*scale)),max(1,round(subject.height*scale)))
    subject=subject.resize(size,Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',CANVAS,(255,255,255,0))
    canvas.alpha_composite(subject,((tw-size[0])//2,(th-size[1])//2))
    return canvas

def mask_from_poly(poly, alpha):
    m=Image.new('L',(CANVAS[0]*2,CANVAS[1]*2),0)
    ImageDraw.Draw(m).polygon([(x*2,y*2) for x,y in poly],fill=255)
    m=m.resize(CANVAS,Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.25))
    return ImageChops.multiply(m,alpha)

def build(source:Path,out:Path):
    out.mkdir(parents=True,exist_ok=True)
    cut=flood_background_rgba(ImageOps.exif_transpose(Image.open(source)).convert('RGB'))
    front=normalize_front(source); front.save(out/'character_front_cutout.png',optimize=True)
    alpha=front.getchannel('A'); masks={k:mask_from_poly(v,alpha) for k,v in POLYS.items()}
    # Overlap the cutout contours to reduce hairline gaps. Visual movement quality is still experimental.
    for name in masks:
        radius=21 if name.startswith(('arm','leg')) else (7 if name in ('head','neck') else 5)
        masks[name]=ImageChops.multiply(masks[name].filter(ImageFilter.MaxFilter(radius*2+1)),alpha)
    arms=Image.new('L',CANVAS,0)
    for k in ('armL_upper','armL_fore','armL_hand','armR_upper','armR_fore','armR_hand'):
        arms=ImageChops.lighter(arms,masks[k])
    union=Image.new('L',CANVAS,0)
    for m in masks.values(): union=ImageChops.lighter(union,m)
    static=front.copy(); static.putalpha(ImageChops.subtract(alpha,union))
    static.save(out/'static_detail.png',optimize=True)
    torso_mask=masks['torso']
    arms_np=np.asarray(arms.filter(ImageFilter.MaxFilter(9)))
    torso_np=np.asarray(torso_mask)
    inpaint_mask=np.where((arms_np>8)&(torso_np>8),255,0).astype(np.uint8)
    repaired=cv2.inpaint(np.asarray(front.convert('RGB')),inpaint_mask,7,cv2.INPAINT_TELEA)
    under=Image.fromarray(np.dstack([repaired,np.asarray(torso_mask)]).astype(np.uint8),'RGBA')
    under.save(out/'body_underlay.png',optimize=True)
    torso_clean=ImageChops.subtract(torso_mask,arms)
    for name,mask in masks.items():
        if name=='torso': mask=torso_clean
        layer=front.copy(); layer.putalpha(mask); layer.save(out/f'{name}.png',optimize=True)
    rig={
      'version':'1.3.0','canvas':{'width':CANVAS[0],'height':CANVAS[1]},
      'source_art':'Recovered user-provided Gurnov_2D_character_front.png; background removed and proportionally fitted.',
      'portrait_similarity':'NOT_PROVEN; original drawn head retained as fallback.',
      'layers':[{'id':k,'file':f'{k}.png','pivot':PIVOTS[k],'parent':PARENTS[k],'z':(100 if k=='static_detail' else z)} for z,k in enumerate(PIVOTS)],
      'joint_overlap_px':42,
      'joint_validation':'Static reconstruction tested; dynamic deformation is NOT ACCEPTED pending manual cleanup.'
    }
    (out/'skeleton.json').write_text(json.dumps(rig,ensure_ascii=False,indent=2),encoding='utf-8')
    return {'canvas':list(CANVAS),'source_size':list(Image.open(source).size),'subject_bbox':list(cut.getchannel('A').getbbox()),'layers':len(PIVOTS),'png_files':len(list(out.glob('*.png')))}
if __name__=='__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('--source',required=True); ap.add_argument('--out',required=True); a=ap.parse_args()
    print(json.dumps(build(Path(a.source),Path(a.out)),ensure_ascii=False,indent=2))
