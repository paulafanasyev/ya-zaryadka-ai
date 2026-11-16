#!/usr/bin/env python3
"""Render cyclic preview GIFs from the generated transparent layers."""
from PIL import Image, ImageDraw
from pathlib import Path
import argparse, math, json

def mul(A,B):
 a,b,c,d,e,f=A; g,h,i,j,k,l=B
 return (a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f)
def T(x,y): return (1,0,0,1,x,y)
def R(deg):
 t=math.radians(deg); c=math.cos(t); s=math.sin(t); return (c,s,-s,c,0,0)
def about(p,a): return mul(mul(T(*p),R(a)),T(-p[0],-p[1]))
def inv(m):
 a,b,c,d,e,f=m; q=a*d-b*c; A=d/q; B=-b/q; C=-c/q; D=a/q
 return (A,B,C,D,-A*e-C*f,-B*e-D*f)
def transform(canvas,img,m):
 bbox=img.getchannel("A").getbbox()
 if not bbox:return
 x0,y0,x1,y1=bbox; pts=[]
 for x,y in ((x0,y0),(x1,y0),(x0,y1),(x1,y1)):
  a,b,c,d,e,f=m; pts.append((a*x+c*y+e,b*x+d*y+f))
 dx=max(0,math.floor(min(x for x,y in pts))-2); dy=max(0,math.floor(min(y for x,y in pts))-2)
 rx=min(370,math.ceil(max(x for x,y in pts))+2); by=min(940,math.ceil(max(y for x,y in pts))+2)
 if rx<=dx or by<=dy:return
 z=mul(T(-x0,-y0),mul(inv(m),T(dx,dy)))
 crop=img.crop(bbox).transform((rx-dx,by-dy),Image.Transform.AFFINE,(z[0],z[2],z[4],z[1],z[3],z[5]),resample=Image.Resampling.BICUBIC)
 canvas.alpha_composite(crop,(dx,dy))

def main():
 ap=argparse.ArgumentParser(); ap.add_argument("--assets",default="./gurnov-assets/assets"); ap.add_argument("--out",default="./gurnov-assets/previews"); args=ap.parse_args()
 A=Path(args.assets); P=Path(args.out); P.mkdir(parents=True,exist_ok=True)
 names=["static_detail","legL_foot","legR_foot","legL_shin","legR_shin","legL_thigh","legR_thigh","torso","neck","head","armL_upper","armR_upper","armL_fore","armR_fore","armL_hand","armR_hand"]
 im={n:Image.open(A/(n+".png")).convert("RGBA") for n in names}; W,H=370,940
 def render(kind,t):
  out=Image.new("RGBA",(W,H),(255,255,255,0)); s=math.sin(2*math.pi*t); w=(1-math.cos(2*math.pi*t))/2
  p={"la":0,"ra":0,"laf":0,"raf":0,"lt":0,"rt":0,"ls":0,"rs":0,"lf":0,"rf":0,"head":0,"torso":0,"bob":0}
  if kind=="presenter": p.update(bob=1.2*s,la=2*s,ra=-2*s,head=1*s)
  elif kind=="arm_raise": p.update(bob=1.2*s,la=110*w,ra=-110*w,laf=-12*w,raf=12*w)
  elif kind=="march": p.update(lt=8*s,rt=-8*s,ls=-22*max(0,s),rs=22*max(0,-s),lf=-8*s,rf=8*s,la=-10*s,ra=10*s,bob=1.5*abs(s))
  elif kind=="squat": p.update(lt=6*w,rt=-6*w,ls=-30*w,rs=30*w,lf=12*w,rf=-12*w,la=-7*w,ra=7*w,laf=-12*w,raf=12*w,bob=2*w)
  elif kind=="side_bend": p.update(torso=9*s,head=-5*s,la=4*s,ra=-4*s,bob=1.2*math.cos(2*math.pi*t))
  root=about((186,430),p["torso"]); root=mul(T(0,p["bob"]),root)
  transform(out,im["static_detail"],(1,0,0,1,0,0))
  for side,hip,knee,ankle,th,sh,fo in [("L",(150,438),(144,645),(139,842),p["lt"],p["ls"],p["lf"]),("R",(230,438),(236,645),(244,845),p["rt"],p["rs"],p["rf"])]:
   lm=mul(about(hip,th),root); sm=mul(lm,about(knee,sh)); fm=mul(sm,about(ankle,fo))
   transform(out,im[f"leg{side}_foot"],fm); transform(out,im[f"leg{side}_shin"],sm); transform(out,im[f"leg{side}_thigh"],lm)
  transform(out,im["torso"],root); transform(out,im["neck"],root); transform(out,im["head"],mul(root,about((196,137),p["head"])))
  for side,shoulder,elbow,wrist,u,f in [("L",(96,181),(76,333),(66,425),p["la"],p["laf"]),("R",(282,181),(312,333),(332,425),p["ra"],p["raf"])]:
   am=mul(root,about(shoulder,u)); fm=mul(am,about(elbow,f)); hm=mul(fm,about(wrist,0))
   transform(out,im[f"arm{side}_upper"],am); transform(out,im[f"arm{side}_fore"],fm); transform(out,im[f"arm{side}_hand"],hm)
  return out
 for kind,frames,dur in [("presenter",48,2400),("arm_raise",64,3200),("march",48,2400),("squat",64,3200),("side_bend",60,3000)]:
  seq=[]
  for i in range(frames):
   x=render(kind,i/frames); bg=Image.new("RGBA",(W,H),(248,250,252,255)); bg.alpha_composite(x)
   seq.append(bg.convert("P",palette=Image.Palette.ADAPTIVE))
  seq[0].save(P/(kind+".gif"),save_all=True,append_images=seq[1:],duration=dur//frames,loop=0,disposal=2,optimize=True)
 print(json.dumps({"gifs":["presenter","arm_raise","march","squat","side_bend"],"canvas":[W,H]}))
if __name__=="__main__": main()
