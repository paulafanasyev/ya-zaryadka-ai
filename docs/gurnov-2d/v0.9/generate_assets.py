#!/usr/bin/env python3
"""Generate transparent anatomical cut-out layers from a supplied Gurnov turnaround sheet."""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
from pathlib import Path
from collections import deque
import argparse, json

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--source",required=True,help="Turnaround sheet image; front full-body character is cropped from top-left")
    ap.add_argument("--out",default="./gurnov-assets")
    args=ap.parse_args()
    root=Path(args.out); assets=root/"assets"; assets.mkdir(parents=True,exist_ok=True)
    sheet=Image.open(args.source).convert("RGB")
    front=sheet.crop((0,0,370,940)).convert("RGBA")
    W,H=front.size; px=front.load()
    seen=bytearray(W*H); q=deque()
    def bg(x,y):
        r,g,b,_=px[x,y]
        return r>241 and g>241 and b>239 and max(r,g,b)-min(r,g,b)<22
    for x in range(W):
        for y in (0,H-1):
            if bg(x,y) and not seen[y*W+x]: seen[y*W+x]=1; q.append((x,y))
    for y in range(H):
        for x in (0,W-1):
            if bg(x,y) and not seen[y*W+x]: seen[y*W+x]=1; q.append((x,y))
    while q:
        x,y=q.popleft()
        for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if 0<=nx<W and 0<=ny<H and not seen[ny*W+nx] and bg(nx,ny):
                seen[ny*W+nx]=1; q.append((nx,ny))
    for y in range(H):
        for x in range(W):
            if seen[y*W+x]:
                r,g,b,a=px[x,y]; px[x,y]=(r,g,b,0)
    front.save(assets/"character_front_cutout.png")
    polys={
      "head":[(139,12),(250,12),(265,72),(254,128),(240,150),(145,150),(132,105),(130,55)],
      "neck":[(158,111),(247,111),(255,181),(151,181)],
      "torso":[(121,126),(249,126),(267,144),(282,169),(288,205),(280,236),(286,404),(278,438),(92,438),(84,404),(90,236),(82,205),(88,169),(103,144)],
      "armL_upper":[(88,151),(125,154),(151,178),(143,225),(120,296),(95,343),(71,364),(45,354),(44,315),(60,233),(74,180)],
      "armL_fore":[(49,319),(94,314),(88,385),(82,434),(61,444),(40,429),(38,383)],
      "armL_hand":[(39,414),(80,411),(86,475),(78,507),(41,505),(27,466)],
      "armR_upper":[(272,153),(307,158),(334,182),(347,233),(350,300),(340,339),(318,365),(295,354),(283,324),(272,270),(263,216)],
      "armR_fore":[(289,312),(340,310),(363,380),(367,431),(338,449),(311,433),(302,382)],
      "armR_hand":[(318,411),(354,410),(364,469),(357,507),(322,505),(309,466)],
      "legL_thigh":[(100,427),(193,427),(191,485),(184,555),(181,631),(164,675),(119,675),(101,646),(96,565)],
      "legR_thigh":[(190,427),(299,427),(302,565),(297,646),(272,678),(220,678),(201,636),(197,555),(192,485)],
      "legL_shin":[(96,618),(181,622),(178,829),(164,862),(111,862),(97,835),(91,730)],
      "legR_shin":[(196,616),(306,612),(309,733),(305,843),(279,869),(215,868),(200,831)],
      "legL_foot":[(72,814),(161,818),(183,851),(185,904),(65,911),(60,877)],
      "legR_foot":[(201,812),(315,809),(332,878),(324,918),(183,909),(184,847)]
    }
    alpha=front.getchannel("A"); masks={}
    for name,poly in polys.items():
        m=Image.new("L",(W*2,H*2),0)
        ImageDraw.Draw(m).polygon([(int(x*2),int(y*2)) for x,y in poly],fill=255)
        m=m.resize((W,H),Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.25))
        masks[name]=ImageChops.multiply(m,alpha)
    union=Image.new("L",(W,H),0)
    for m in masks.values(): union=ImageChops.lighter(union,m)
    static=front.copy(); static.putalpha(ImageChops.subtract(alpha,union)); static.save(assets/"static_detail.png")
    # Clean torso underpainting: remove arm pixels only inside the torso mask and
    # fill each row from its nearest intact jacket pixel to avoid white inpaint halos.
    body_mask=Image.new("L",(W*2,H*2),0)
    ImageDraw.Draw(body_mask).polygon([(x*2,y*2) for x,y in polys["torso"]],fill=255)
    body_alpha=ImageChops.multiply(body_mask.resize((W,H),Image.Resampling.LANCZOS),alpha)
    arm_union=Image.new("L",(W,H),0)
    for key in ("armL_upper","armL_fore","armL_hand","armR_upper","armR_fore","armR_hand"):
        arm_union=ImageChops.lighter(arm_union,masks[key])
    arm_mask=np.asarray(ImageChops.multiply(arm_union,body_alpha)).copy()
    arm_mask=np.asarray(Image.fromarray(arm_mask.astype(np.uint8)).filter(ImageFilter.MaxFilter(7)))
    body_np=np.asarray(body_alpha)>16
    rgb=np.asarray(front.convert("RGB")).copy(); filled=rgb.copy()
    for yy in range(H):
        valid=np.where(body_np[yy] & (arm_mask[yy]==0))[0]
        missing=np.where(body_np[yy] & (arm_mask[yy]>0))[0]
        if len(valid) and len(missing):
            nearest=valid[np.abs(valid[:,None]-missing[None,:]).argmin(axis=0)]
            filled[yy,missing]=rgb[yy,nearest]
    Image.fromarray(np.dstack([filled,np.asarray(body_alpha)]).astype(np.uint8),"RGBA").save(assets/"body_underlay.png",optimize=True)
    for name,m in masks.items():
        layer=front.copy(); layer.putalpha(m); layer.save(assets/(name+".png"),optimize=True)
    rig={
      "version":"0.9.0","canvas":{"width":W,"height":H},
      "layers":["body_underlay","static_detail",*polys.keys()],
      "arms":{"screen_left":{"shoulder":[96,181],"elbow":[76,333],"wrist":[66,425]},"screen_right":{"shoulder":[282,181],"elbow":[312,333],"wrist":[332,425]}},
      "legs":{"screen_left":{"hip":[150,438],"knee":[144,645],"ankle":[139,842]},"screen_right":{"hip":[230,438],"knee":[236,645],"ankle":[244,845]}},
      "joint_overlap_px":26,
      "stage":{"width":370,"height":1100,"y_offset":160},
      "likeness":"NOT_PROVEN_1_TO_1",
      "likeness":"NOT_PROVEN_1_TO_1"
    }
    (assets/"rig.json").write_text(json.dumps(rig,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({"layers":len(polys)+1,"transparent_pngs":len(list(assets.glob("*.png"))),"rig_json":"written"}))
if __name__=="__main__": main()
