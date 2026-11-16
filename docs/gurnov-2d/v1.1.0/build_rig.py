from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageChops
import numpy as np
from pathlib import Path
import argparse, json

parser=argparse.ArgumentParser(description='Build Gurnov transparent 2D cut-out rig')
parser.add_argument('--source',required=True,help='Turnaround sheet; front full-body view must occupy the upper-left 370x940 area')
parser.add_argument('--out',default='./gurnov-assets',help='Output directory')
args=parser.parse_args()
ROOT=Path(args.out)
ASSETS=ROOT/'assets'; PRE=ROOT/'previews'
ASSETS.mkdir(parents=True,exist_ok=True); PRE.mkdir(parents=True,exist_ok=True)
SRC=Path(args.source)
if not SRC.exists(): raise FileNotFoundError(SRC)

sheet=Image.open(SRC).convert('RGB')
front=sheet.crop((0,0,370,940)).convert('RGBA')
W,H=front.size
px=front.load()
from collections import deque
seen=bytearray(W*H)
q=deque()
def is_bg(x,y):
    r,g,b,_=px[x,y]
    return r>241 and g>241 and b>239 and (max(r,g,b)-min(r,g,b))<22
for x in range(W):
    for y in (0,H-1):
        if is_bg(x,y):
            i=y*W+x
            if not seen[i]: seen[i]=1; q.append((x,y))
for y in range(H):
    for x in (0,W-1):
        if is_bg(x,y):
            i=y*W+x
            if not seen[i]: seen[i]=1; q.append((x,y))
while q:
    x,y=q.popleft()
    for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
        if 0<=nx<W and 0<=ny<H:
            i=ny*W+nx
            if not seen[i] and is_bg(nx,ny):
                seen[i]=1; q.append((nx,ny))
for y in range(H):
    for x in range(W):
        if seen[y*W+x]:
            r,g,b,a=px[x,y]; px[x,y]=(r,g,b,0)
front.save(ASSETS/'character_front_cutout.png')

polys={
 'head':[(139,12),(250,12),(265,72),(254,128),(240,150),(145,150),(132,105),(130,55)],
 'neck':[(158,111),(247,111),(255,181),(151,181)],
 'torso':[(121,126),(249,126),(267,144),(282,169),(288,205),(280,236),(286,404),(278,438),(92,438),(84,404),(90,236),(82,205),(88,169),(103,144)],
 'armL_upper':[(82,145),(134,145),(161,169),(154,220),(130,294),(98,352),(71,372),(43,360),(42,315),(58,230),(72,178)],
 'armL_fore':[(49,319),(94,314),(88,385),(82,434),(61,444),(40,429),(38,383)],
 'armL_hand':[(39,414),(80,411),(86,475),(78,507),(41,505),(27,466)],
 'armR_upper':[(236,145),(288,145),(300,178),(314,230),(328,315),(327,360),(299,372),(272,352),(242,294),(216,220),(209,169)],
 'armR_fore':[(289,312),(340,310),(363,380),(367,431),(338,449),(311,433),(302,382)],
 'armR_hand':[(318,411),(354,410),(364,469),(357,507),(322,505),(309,466)],
 'legL_thigh':[(100,427),(193,427),(191,485),(184,555),(181,631),(164,675),(119,675),(101,646),(96,565)],
 'legR_thigh':[(190,427),(299,427),(302,565),(297,646),(272,678),(220,678),(201,636),(197,555),(192,485)],
 'legL_shin':[(96,618),(181,622),(178,829),(164,862),(111,862),(97,835),(91,730)],
 'legR_shin':[(196,616),(306,612),(309,733),(305,843),(279,869),(215,868),(200,831)],
 'legL_foot':[(72,814),(161,818),(183,851),(185,904),(65,911),(60,877)],
 'legR_foot':[(201,812),(315,809),(332,878),(324,918),(183,909),(184,847)],
}
region_masks={}
for name,poly in polys.items():
    m=Image.new('L',(W*2,H*2),0)
    d=ImageDraw.Draw(m)
    d.polygon([(int(x*2),int(y*2)) for x,y in poly],fill=255)
    m=m.resize((W,H),Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(0.25))
    alpha=front.getchannel('A')
    m=Image.composite(m,Image.new('L',(W,H),0),alpha)
    region_masks[name]=m

union=Image.new('L',(W,H),0)
for m in region_masks.values(): union=ImageChops.lighter(union,m)
source_alpha=front.getchannel('A')
static_alpha=ImageChops.subtract(source_alpha,union)
static=front.copy(); static.putalpha(static_alpha)
static.save(ASSETS/'static_detail.png')

rgb=np.asarray(front.convert('RGB')).copy()
body_poly=polys['torso']
body_mask=Image.new('L',(W*2,H*2),0)
ImageDraw.Draw(body_mask).polygon([(x*2,y*2) for x,y in body_poly],fill=255)
body_mask=body_mask.resize((W,H),Image.Resampling.LANCZOS)
body_alpha=ImageChops.multiply(body_mask,source_alpha)
arm_union=ImageChops.lighter(region_masks['armL_upper'],region_masks['armL_fore'])
arm_union=ImageChops.lighter(arm_union,region_masks['armL_hand'])
arm_union=ImageChops.lighter(arm_union,region_masks['armR_upper'])
arm_union=ImageChops.lighter(arm_union,region_masks['armR_fore'])
arm_union=ImageChops.lighter(arm_union,region_masks['armR_hand'])
arm_mask=np.asarray(ImageChops.multiply(arm_union,body_alpha)).copy()
arm_mask=np.asarray(Image.fromarray(arm_mask.astype(np.uint8)).filter(ImageFilter.MaxFilter(7)))
arm_mask=np.where(np.asarray(body_alpha)>16,arm_mask,0).astype(np.uint8)
import cv2
arm_mask_img=Image.fromarray(arm_mask.astype(np.uint8)).filter(ImageFilter.MaxFilter(9))
mask_np=np.asarray(arm_mask_img).copy()
mask_np=np.where(np.asarray(body_alpha)>16,mask_np,0).astype(np.uint8)
inpainted=cv2.inpaint(rgb,mask_np,7,cv2.INPAINT_TELEA)
body_underlay=Image.fromarray(np.dstack([inpainted,np.asarray(body_alpha)]).astype(np.uint8),'RGBA')
body_underlay.save(ASSETS/'body_underlay.png', optimize=True)
for name,m in region_masks.items():
    layer=front.copy(); layer.putalpha(m)
    layer.save(ASSETS/f'{name}.png',optimize=True)

rig={
 'version':'1.1.0', 'canvas':{'width':W,'height':H},
 'stage':{'width':500,'height':1100,'x_offset':65,'y_offset':160},
 'source_art':'AI-assisted 2D redraw guided by the user-provided frontal and profile reference photos and the existing Gurnov turnaround sheet.',
 'likeness_note':'Portrait similarity remains an artistic approximation and is not a verified 1:1 match.',
 'layers':['body_underlay','static_detail','legL_foot','legR_foot','legL_shin','legR_shin','legL_thigh','legR_thigh','torso','neck','head','armL_upper','armR_upper','armL_fore','armR_fore','armL_hand','armR_hand'],
 'arms':{
   'screen_left':{'shoulder':[111,181],'elbow':[76,333],'wrist':[66,425],'hand_tip':[58,492]},
   'screen_right':{'shoulder':[258,181],'elbow':[312,333],'wrist':[332,425],'hand_tip':[345,492]},
 },
 'legs':{
   'screen_left':{'hip':[150,438],'knee':[144,645],'ankle':[139,842],'toe':[151,892]},
   'screen_right':{'hip':[230,438],'knee':[236,645],'ankle':[244,845],'toe':[252,892]},
 },
 'head_pivot':[196,137],
 'render_order':['body_underlay','legL_foot','legR_foot','legL_shin','legR_shin','legL_thigh','legR_thigh','torso','neck','head','armL_upper','armR_upper','armL_fore','armR_fore','armL_hand','armR_hand'],
 'joint_overlap_px':26,
 'motion_presets':{
   'presenter':'subtle breathing, slight head motion, relaxed arms',
   'arm_raise':'cyclic shoulder elevation with small elbow bend',
   'march':'alternating hip rotation and knee bend; no full-leg translation',
   'squat':'controlled squat with knee flexion',
   'side_bend':'small torso sway and opposing head correction'
 }
}
(ASSETS/'rig.json').write_text(json.dumps(rig,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'version':'1.1.0','asset_pngs':len(list(ASSETS.glob('*.png'))),'rig_json':'written'},ensure_ascii=False))
