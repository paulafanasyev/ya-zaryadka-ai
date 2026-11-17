#!/usr/bin/env python3
"""Render experimental sprite-rig tests from PNG layers only; no source video is played."""
from pathlib import Path
import argparse, json, math
import numpy as np
from PIL import Image, ImageDraw

W,H=500,1100
X_OFFSET,Y_OFFSET=65,160
PARTS=['static_detail','legL_foot','legR_foot','legL_shin','legR_shin','legL_thigh','legR_thigh','torso','neck','head','armL_upper','armR_upper','armL_fore','armR_fore','armL_hand','armR_hand']
PIVOTS={
 'body_underlay':(186,430),'torso':(186,430),'neck':(196,180),'head':(196,137),
 'armL_upper':(111,181),'armR_upper':(258,181),'armL_fore':(76,333),'armR_fore':(312,333),
 'armL_hand':(66,425),'armR_hand':(332,425),'legL_thigh':(150,438),'legR_thigh':(230,438),
 'legL_shin':(144,645),'legR_shin':(236,645),'legL_foot':(139,842),'legR_foot':(244,845)
}
def mm(A,B):
    a,b,c,d,e,f=A; g,h,i,j,k,l=B
    return (a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f)
def T(x,y): return (1,0,0,1,x,y)
def R(deg):
    t=math.radians(deg); c=math.cos(t); s=math.sin(t)
    return (c,s,-s,c,0,0)
def around(p,deg): return mm(mm(T(*p),R(deg)),T(-p[0],-p[1]))
def apply(m,x,y):
    a,b,c,d,e,f=m
    return (a*x+c*y+e,b*x+d*y+f)
def inv(m):
    a,b,c,d,e,f=m; det=a*d-b*c
    ia=d/det; ib=-b/det; ic=-c/det; id_=a/det
    return (ia,ib,ic,id_,-ia*e-ic*f,-ib*e-id_*f)
def paste(canvas,img,m):
    bbox=img.getchannel('A').getbbox()
    if not bbox: return
    x0,y0,x1,y1=bbox
    corners=[apply(m,x0,y0),apply(m,x1,y0),apply(m,x0,y1),apply(m,x1,y1)]
    dx=max(0,math.floor(min(v[0] for v in corners))-2)
    dy=max(0,math.floor(min(v[1] for v in corners))-2)
    rx=min(W,math.ceil(max(v[0] for v in corners))+2)
    by=min(H,math.ceil(max(v[1] for v in corners))+2)
    if rx<=dx or by<=dy: return
    mapping=mm(T(-x0,-y0),mm(inv(m),T(dx,dy)))
    crop=img.crop(bbox).transform((rx-dx,by-dy),Image.Transform.AFFINE,
        (mapping[0],mapping[2],mapping[4],mapping[1],mapping[3],mapping[5]),
        resample=Image.Resampling.BICUBIC)
    canvas.alpha_composite(crop,(dx,dy))

class Renderer:
    def __init__(self,assets):
        self.assets=Path(assets)
        self.img={name:Image.open(self.assets/f'{name}.png').convert('RGBA') for name in PARTS}
        self.under=Image.open(self.assets/'body_underlay.png').convert('RGBA')
    def render(self,angles=None,bob=0):
        ang=angles or {}
        out=Image.new('RGBA',(W,H),(0,0,0,0))
        base=T(X_OFFSET,Y_OFFSET+bob)
        torso=mm(base,around((186,430),ang.get('torso',0)))
        paste(out,self.under,torso)
        for side,hip,knee,ankle in [('L',(150,438),(144,645),(139,842)),('R',(230,438),(236,645),(244,845))]:
            th=f'leg{side}_thigh'; sh=f'leg{side}_shin'; ft=f'leg{side}_foot'
            root=mm(base,around(hip,ang.get(th,0)))
            shmat=mm(root,around(knee,ang.get(sh,0)))
            ftmat=mm(shmat,around(ankle,ang.get(ft,0)))
            paste(out,self.img[ft],ftmat)
            paste(out,self.img[sh],shmat)
            paste(out,self.img[th],root)
        paste(out,self.img['torso'],torso)
        paste(out,self.img['neck'],torso)
        paste(out,self.img['head'],mm(torso,around((196,137),ang.get('head',0))))
        for side,shoulder,elbow,wrist in [('L',(111,181),(76,333),(66,425)),('R',(258,181),(312,333),(332,425))]:
            upper=f'arm{side}_upper'; fore=f'arm{side}_fore'; hand=f'arm{side}_hand'
            root=mm(torso,around(shoulder,ang.get(upper,0)))
            foremat=mm(root,around(elbow,ang.get(fore,0)))
            handmat=mm(foremat,around(wrist,ang.get(hand,0)))
            paste(out,self.img[upper],root)
            paste(out,self.img[fore],foremat)
            paste(out,self.img[hand],handmat)
        paste(out,self.img['static_detail'],base)
        return out

def smooth(t): return t*t*(3-2*t)
def interpolate(motion,t):
    frames=motion['keyframes']
    t=t%1 if motion.get('loop',True) else max(0,min(1,t))
    if t<=frames[0]['at']: return dict(frames[0]['angles'])
    for left,right in zip(frames,frames[1:]):
        if left['at']<=t<=right['at']:
            u=smooth((t-left['at'])/(right['at']-left['at']))
            keys=set(left['angles'])|set(right['angles'])
            return {k:left['angles'].get(k,0)+(right['angles'].get(k,0)-left['angles'].get(k,0))*u for k in keys}
    return dict(frames[-1]['angles'])

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--assets',default='./assets'); p.add_argument('--out',default='./previews')
    p.add_argument('--motion',default='./motion-presets.json'); p.add_argument('--frames',type=int,default=48)
    args=p.parse_args()
    assets=Path(args.assets); out=Path(args.out); out.mkdir(parents=True,exist_ok=True)
    motions=json.loads(Path(args.motion).read_text(encoding='utf-8'))['motions']
    renderer=Renderer(assets)
    source=Image.open(assets/'character_front_cutout.png').convert('RGBA')
    still=renderer.render().crop((X_OFFSET,Y_OFFSET,X_OFFSET+370,Y_OFFSET+940))
    front_white=Image.new('RGBA',source.size,(255,255,255,255)); front_white.alpha_composite(source)
    render_white=Image.new('RGBA',still.size,(255,255,255,255)); render_white.alpha_composite(still)
    fg=np.asarray(source.getchannel('A'))>16
    mae=float(np.abs(np.asarray(front_white.convert('RGB')).astype('int16')-
                     np.asarray(render_white.convert('RGB')).astype('int16'))[fg].mean())
    # Animated renders are deliberately quarantined until a human visual review accepts the joints.
    names=['presenter','idle','arm_raise','march','squat','side_bend']
    for name in names:
        motion=motions[name]; sequence=[]
        for i in range(args.frames):
            t=i/args.frames
            frame=renderer.render(interpolate(motion,t),bob=1.4*math.sin(2*math.pi*t))
            bg=Image.new('RGBA',(W,H),(248,250,252,255)); bg.alpha_composite(frame)
            sequence.append(bg.convert('P',palette=Image.Palette.ADAPTIVE))
        ms=round(motion['durationMs']/args.frames)
        sequence[0].save(out/f'{name}.gif',save_all=True,append_images=sequence[1:],
                         duration=[ms]*args.frames,loop=0,disposal=2,optimize=False)
    report={
      'version':'1.3.0','canvas':[370,940],'stage':[W,H],
      'frame_count_per_cycle':args.frames,'cycles':names,
      'zero_pose_rgb_mae_foreground_vs_source':round(mae,4),
      'zero_pose_approx_reconstruction':'PASS' if mae<8 else 'NOT_PROVEN',
      'joint_animation_visual':'FAIL_NOT_ACCEPTED — visible layer seams and detached-looking joints remain',
      'motion_source':'17 PNG layers and authored keyframes; MP4 is reference-only',
      'photo_head_layer':'not used; original drawn head retained as fallback'
    }
    (out/'render-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=='__main__': main()
