from PIL import Image, ImageDraw
from pathlib import Path
import argparse, math, json

parser=argparse.ArgumentParser(description='Render Gurnov 2D exercise cycles')
parser.add_argument('--assets',default='./gurnov-assets/assets')
parser.add_argument('--out',default='./gurnov-assets/previews')
parser.add_argument('--presets',nargs='+',choices=['presenter','arm_raise','march','squat','side_bend'],default=['presenter','arm_raise','march','squat','side_bend'])
args=parser.parse_args()
A=Path(args.assets); P=Path(args.out); PRE=P
if not A.exists(): raise FileNotFoundError(A)
P.mkdir(parents=True,exist_ok=True)
W,H=500,1100
X_OFFSET,Y_OFFSET=65,160
names=['static_detail','legL_foot','legR_foot','legL_shin','legR_shin','legL_thigh','legR_thigh','torso','neck','head','armL_upper','armR_upper','armL_fore','armR_fore','armL_hand','armR_hand']
imgs={n:Image.open(A/f'{n}.png').convert('RGBA') for n in names}
body_underlay=Image.open(A/'body_underlay.png').convert('RGBA')
_bbox_cache={}

def mul(A,B):
    a,b,c,d,e,f=A; g,h,i,j,k,l=B
    return (a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f)
def T(x,y): return (1,0,0,1,x,y)
def R(deg):
    t=math.radians(deg); c=math.cos(t); s=math.sin(t)
    return (c,s,-s,c,0,0)
def about(p,deg): return mul(mul(T(*p),R(deg)),T(-p[0],-p[1]))
def apply(m,x,y):
    a,b,c,d,e,f=m; return (a*x+c*y+e,b*x+d*y+f)
def inv(m):
    a,b,c,d,e,f=m; det=a*d-b*c
    ia=d/det; ib=-b/det; ic=-c/det; id=a/det
    return (ia,ib,ic,id,-ia*e-ic*f,-ib*e-id*f)
def paste_transformed(canvas,img,m):
    key=id(img)
    if key not in _bbox_cache:
        _bbox_cache[key]=img.getchannel('A').getbbox()
    bbox=_bbox_cache[key]
    if not bbox: return
    x0,y0,x1,y1=bbox
    corners=[apply(m,x0,y0),apply(m,x1,y0),apply(m,x0,y1),apply(m,x1,y1)]
    dx=math.floor(min(p[0] for p in corners))-2
    dy=math.floor(min(p[1] for p in corners))-2
    rx=math.ceil(max(p[0] for p in corners))+2
    by=math.ceil(max(p[1] for p in corners))+2
    dx=max(0,dx); dy=max(0,dy); rx=min(W,rx); by=min(H,by)
    if rx<=dx or by<=dy: return
    outw,outh=rx-dx,by-dy
    mapping=mul(T(-x0,-y0),mul(inv(m),T(dx,dy)))
    crop=img.crop(bbox).transform((outw,outh),Image.Transform.AFFINE,(mapping[0],mapping[2],mapping[4],mapping[1],mapping[3],mapping[5]),resample=Image.Resampling.BICUBIC)
    canvas.alpha_composite(crop,(dx,dy))
def root_matrix(tilt=0,bob=0):
    return T(X_OFFSET,Y_OFFSET+bob)

def render(preset='presenter',phase=0):
    out=Image.new('RGBA',(W,H),(255,255,255,0))
    laU=raU=laF=raF=laH=raH=ltH=rtH=ltS=rtS=ltFoot=rtFoot=headRot=torsoTilt=0
    liftL=liftR=0
    bob=0
    s=math.sin(phase*2*math.pi)
    wave=(1-math.cos(phase*2*math.pi))/2
    if preset=='presenter':
        bob=1.5*math.sin(phase*2*math.pi)
        laU=2*math.sin(phase*2*math.pi+0.6); raU=-2*math.sin(phase*2*math.pi+0.6)
        headRot=1.2*math.sin(phase*2*math.pi)
    elif preset=='arm_raise':
        bob=1.5*math.sin(phase*2*math.pi)
        laU=150*wave; raU=-150*wave
        laF=-12*wave; raF=12*wave
        laH=3*wave; raH=-3*wave
        headRot=1.0*math.sin(phase*2*math.pi)
    elif preset=='march':
        alt=math.sin(phase*2*math.pi)
        liftL=max(0,alt); liftR=max(0,-alt)
        ltH=14*liftL; rtH=-14*liftR
        ltS=-30*liftL; rtS=30*liftR
        ltFoot=-10*liftL; rtFoot=10*liftR
        laU=11*alt; raU=-11*alt
        laF=7*max(0,-alt); raF=-7*max(0,alt)
        bob=2*abs(alt)
    elif preset=='squat':
        q=wave
        ltH=6*q; rtH=-6*q
        ltS=-30*q; rtS=30*q
        ltFoot=18*q; rtFoot=-18*q
        laU=-8*q; raU=8*q
        laF=-15*q; raF=15*q
        bob=3*q
    elif preset=='side_bend':
        torsoTilt=10*s
        headRot=-6*s
        laU=5*s; raU=-5*s
        bob=1.5*math.cos(phase*2*math.pi)

    base=root_matrix(0,bob)
    upper_root=mul(base,about((186,430),torsoTilt))
    paste_transformed(out,body_underlay,upper_root)
    for side,hip,knee,ankle,thH,shS,footA,lift in [
        ('L',(150,438),(144,645),(139,842),ltH,ltS,ltFoot,liftL),
        ('R',(230,438),(236,645),(244,845),rtH,rtS,rtFoot,liftR)]:
        legroot=mul(base,about(hip,thH))
        shmat=mul(legroot,about(knee,shS))
        footmat=mul(shmat,about(ankle,footA))
        paste_transformed(out,imgs[f'leg{side}_foot'],footmat)
        paste_transformed(out,imgs[f'leg{side}_shin'],shmat)
        paste_transformed(out,imgs[f'leg{side}_thigh'],legroot)
    paste_transformed(out,imgs['torso'],upper_root)
    paste_transformed(out,imgs['neck'],upper_root)
    headmat=mul(upper_root,about((196,137),headRot))
    paste_transformed(out,imgs['head'],headmat)
    for side,shoulder,elbow,wrist,u,f,h in [
        ('L',(111,181),(76,333),(66,425),laU,laF,laH),
        ('R',(258,181),(312,333),(332,425),raU,raF,raH)]:
        armroot=mul(upper_root,about(shoulder,u))
        fore=mul(armroot,about(elbow,f))
        hand=mul(fore,about(wrist,h))
        paste_transformed(out,imgs[f'arm{side}_upper'],armroot)
        paste_transformed(out,imgs[f'arm{side}_fore'],fore)
        paste_transformed(out,imgs[f'arm{side}_hand'],hand)
    return out

front=Image.open(A/'character_front_cutout.png').convert('RGBA')
default=render('presenter',0)
front.save(P/'source_front.png')
default.save(P/'presenter_still.png')

poses=[('presenter',0),('arm_raise',0.5),('march',0.25),('march',0.75),('squat',0.5),('side_bend',0.25)]
thumbs=[]
for name,ph in poses:
    im=render(name,ph)
    im.thumbnail((185,470),Image.Resampling.LANCZOS)
    tile=Image.new('RGBA',(205,500),(248,250,252,255))
    tile.alpha_composite(im,((205-im.width)//2,8))
    d=ImageDraw.Draw(tile); d.text((9,478),f'{name} {ph:.2f}',fill=(24,40,70,255))
    thumbs.append(tile)
contact=Image.new('RGBA',(205*3,500*2),(238,242,247,255))
for i,tile in enumerate(thumbs): contact.alpha_composite(tile,((i%3)*205,(i//3)*500))
contact.convert('RGB').save(P/'motion_contact_sheet.jpg',quality=94)

cycle_specs={'presenter':(2.0,48),'arm_raise':(2.0,48),'march':(2.0,48),'squat':(2.0,48),'side_bend':(2.0,48)}
for preset in args.presets:
    duration,frames=cycle_specs[preset]
    seq=[]
    for i in range(frames):
        im=render(preset,i/frames).convert('RGBA')
        bg=Image.new('RGBA',(W,H),(248,250,252,255)); bg.alpha_composite(im)
        seq.append(bg.convert('P',palette=Image.Palette.ADAPTIVE))
    target_ms=int(duration*1000)
    durations=[50 if (i+1)%6==0 else 40 for i in range(frames)]
    assert sum(durations)==target_ms, (preset,sum(durations),target_ms)
    seq[0].save(PRE/f'{preset}.gif',save_all=True,append_images=seq[1:],duration=durations,loop=0,disposal=2,optimize=False)

import numpy as np
arr1=np.asarray(front).astype('int16')
arr2=np.asarray(default.crop((X_OFFSET,Y_OFFSET,X_OFFSET+370,Y_OFFSET+940))).astype('int16')
mae=float(np.abs(arr1-arr2).mean())
report={'version':'1.1.0','canvas':[W,H], 'x_offset':X_OFFSET, 'fps':24,
        'preset_gifs':['presenter.gif','arm_raise.gif','march.gif','squat.gif','side_bend.gif'],
        'layers':len(json.loads((A/'rig.json').read_text(encoding='utf-8'))['layers']),
        'default_composite_vs_source_mae':round(mae,4),
        'visual_acceptance':'NOT_PROVEN — portrait is an approximation and needs user review.',
        'browser_runtime':'NOT_PROVEN — needs real browser/device validation.'}
(P/'render_report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({'gif_files':len(list(P.glob('*.gif'))),'canvas':[W,H], 'x_offset':X_OFFSET,'fps':24},ensure_ascii=False))
