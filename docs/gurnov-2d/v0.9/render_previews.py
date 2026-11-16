#!/usr/bin/env python3
"""Render Gurnov v0.9 2D cut-out exercise cycles at 24 fps."""
from PIL import Image
from pathlib import Path
import argparse, math, json

def mul(A,B):
    a,b,c,d,e,f=A; g,h,i,j,k,l=B
    return (a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f)
def T(x,y): return (1,0,0,1,x,y)
def R(deg):
    t=math.radians(deg); c=math.cos(t); s=math.sin(t)
    return (c,s,-s,c,0,0)
def about(p,deg): return mul(mul(T(*p),R(deg)),T(-p[0],-p[1]))
def inv(m):
    a,b,c,d,e,f=m; z=a*d-b*c
    A=d/z; B=-b/z; C=-c/z; D=a/z
    return (A,B,C,D,-A*e-C*f,-B*e-D*f)
def apply(m,x,y):
    a,b,c,d,e,f=m
    return (a*x+c*y+e,b*x+d*y+f)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--assets",default="./gurnov-assets/assets")
    ap.add_argument("--out",default="./gurnov-assets/previews")
    ap.add_argument("--presets",nargs="+",choices=["presenter","arm_raise","march","squat","side_bend"],
                    default=["presenter","arm_raise","march","squat","side_bend"])
    args=ap.parse_args()
    A=Path(args.assets); P=Path(args.out); P.mkdir(parents=True,exist_ok=True)
    W,H,Y=370,1100,160
    names=["legL_foot","legR_foot","legL_shin","legR_shin","legL_thigh","legR_thigh",
           "torso","neck","head","armL_upper","armR_upper","armL_fore","armR_fore","armL_hand","armR_hand"]
    imgs={n:Image.open(A/(n+".png")).convert("RGBA") for n in names}
    underlay=Image.open(A/"body_underlay.png").convert("RGBA")
    boxes={}
    def paste(canvas,img,m):
        key=id(img)
        if key not in boxes: boxes[key]=img.getchannel("A").getbbox()
        bb=boxes[key]
        if not bb:return
        x0,y0,x1,y1=bb
        pts=[apply(m,x,y) for x,y in ((x0,y0),(x1,y0),(x0,y1),(x1,y1))]
        dx=max(0,math.floor(min(x for x,y in pts))-2)
        dy=max(0,math.floor(min(y for x,y in pts))-2)
        rx=min(W,math.ceil(max(x for x,y in pts))+2)
        by=min(H,math.ceil(max(y for x,y in pts))+2)
        if rx<=dx or by<=dy:return
        z=mul(T(-x0,-y0),mul(inv(m),T(dx,dy)))
        crop=img.crop(bb).transform((rx-dx,by-dy),Image.Transform.AFFINE,
             (z[0],z[2],z[4],z[1],z[3],z[5]),resample=Image.Resampling.BICUBIC)
        canvas.alpha_composite(crop,(dx,dy))

    def render(kind,phase):
        out=Image.new("RGBA",(W,H),(255,255,255,0))
        s=math.sin(2*math.pi*phase); wave=(1-math.cos(2*math.pi*phase))/2
        la=ra=laf=raf=lt=rt=ls=rs=lf=rf=left_lift=right_lift=head=tilt=bob=0
        if kind=="presenter":
            bob=1.5*s; la=2*s; ra=-2*s; head=1.2*s
        elif kind=="arm_raise":
            bob=1.5*s; la=170*wave; ra=-170*wave
            laf=-12*wave; raf=12*wave; head=1*s
        elif kind=="march":
            left_lift=max(0,s); right_lift=max(0,-s)
            lt=-15*left_lift; rt=15*right_lift
            ls=14*left_lift; rs=-14*right_lift
            lf=-5*left_lift; rf=5*right_lift
            la=11*s; ra=-11*s; bob=2*abs(s)
        elif kind=="squat":
            lt=6*wave; rt=-6*wave; ls=-30*wave; rs=30*wave
            lf=18*wave; rf=-18*wave; la=-8*wave; ra=8*wave
            laf=-15*wave; raf=15*wave; bob=3*wave
        elif kind=="side_bend":
            tilt=10*s; head=-6*s; la=5*s; ra=-5*s
            bob=1.5*math.cos(2*math.pi*phase)

        base=T(0,Y+bob)
        upper=mul(base,about((186,430),tilt))
        paste(out,underlay,upper)
        for side,hip,knee,ankle,th,sh,fo,lift in [
            ("L",(150,438),(144,645),(139,842),lt,ls,lf,left_lift),
            ("R",(230,438),(236,645),(244,845),rt,rs,rf,right_lift)]:
            leg=mul(base,mul(T(0,-62*lift),about(hip,th)))
            shin=mul(leg,about(knee,sh)); foot=mul(shin,about(ankle,fo))
            paste(out,imgs["leg"+side+"_foot"],foot)
            paste(out,imgs["leg"+side+"_shin"],shin)
            paste(out,imgs["leg"+side+"_thigh"],leg)
        paste(out,imgs["torso"],upper)
        paste(out,imgs["neck"],upper)
        paste(out,imgs["head"],mul(upper,about((196,137),head)))
        for side,shoulder,elbow,wrist,u,f in [
            ("L",(96,181),(76,333),(66,425),la,laf),
            ("R",(282,181),(312,333),(332,425),ra,raf)]:
            arm=mul(upper,about(shoulder,u))
            fore=mul(arm,about(elbow,f)); hand=mul(fore,about(wrist,0))
            paste(out,imgs["arm"+side+"_upper"],arm)
            paste(out,imgs["arm"+side+"_fore"],fore)
            paste(out,imgs["arm"+side+"_hand"],hand)
        return out

    for name in args.presets:
        frames=48; duration=2000
        seq=[]
        for i in range(frames):
            frame=render(name,i/frames).convert("RGBA")
            bg=Image.new("RGBA",(W,H),(248,250,252,255)); bg.alpha_composite(frame)
            seq.append(bg.convert("P",palette=Image.Palette.ADAPTIVE))
        # GIF stores delays in 10 ms units. Alternate 40/50 ms to total exactly 2,000 ms.
        durations=[50 if (i+1)%6==0 else 40 for i in range(frames)]
        assert sum(durations)==duration, (name,sum(durations),duration)
        seq[0].save(P/(name+".gif"),save_all=True,append_images=seq[1:],
                    duration=durations,loop=0,disposal=2,optimize=False)
    print(json.dumps({"version":"0.9.0","fps":24,"canvas":[W,H],"presets":args.presets}))
if __name__=="__main__": main()
