import xml.etree.ElementTree as ET, cairosvg, math
from PIL import Image,ImageDraw
from pathlib import Path
base=Path(__file__).parent; svg=base/'gurnov-puppet.svg'; ns='{http://www.w3.org/2000/svg}'
parents={'pelvis':None,'torso':'pelvis','neck':'torso','head':'neck','arm_left_upper':'torso','arm_right_upper':'torso','arm_left_forearm':'arm_left_upper','arm_right_forearm':'arm_right_upper','hand_left':'arm_left_forearm','hand_right':'arm_right_forearm','leg_left_thigh':'pelvis','leg_right_thigh':'pelvis','leg_left_shin':'leg_left_thigh','leg_right_shin':'leg_right_thigh','foot_left':'leg_left_shin','foot_right':'leg_right_shin','static_detail':None}
poses={'neutral':{},'arms_up':{'arm_left_upper':108,'arm_left_forearm':20,'arm_right_upper':-108,'arm_right_forearm':-20},'march_left':{'leg_left_thigh':40,'leg_left_shin':-100,'foot_left':8,'arm_left_upper':-18,'arm_right_upper':18},'squat':{'leg_left_thigh':15,'leg_right_thigh':-15,'leg_left_shin':-22,'leg_right_shin':22,'torso':-3},'bend_left':{'torso':-9,'neck':3,'head':6}}
def mm(a,b):return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]]
def rot(deg,x,y):
 r=math.radians(deg);c=math.cos(r);s=math.sin(r);return[c,s,-s,c,x-c*x+s*y,y-s*x-c*y]
imgs=[]
for pname,pose in poses.items():
 root=ET.parse(svg).getroot(); groups={e.get('id'):e for e in root.findall(f'{ns}g')}; piv={k:tuple(map(float,groups[k].get('data-pivot').split(','))) for k in groups}; worlds={}
 def world(id):
  if id not in worlds:
   x,y=piv[id]; own=rot(pose.get(id,0),x,y); par=parents[id]; worlds[id]=mm(world(par),own) if par else own
  return worlds[id]
 for id,el in groups.items(): el.set('transform','matrix('+' '.join(f'{v:.6f}' for v in world(id))+')')
 out=base/f'pose_{pname}.png'; cairosvg.svg2png(bytestring=ET.tostring(root),write_to=str(out),output_width=384,output_height=512,background_color='white')
 im=Image.open(out).convert('RGB').resize((300,400)); canvas=Image.new('RGB',(320,440),'white');canvas.paste(im,(10,25));ImageDraw.Draw(canvas).text((12,6),pname,fill='black');imgs.append(canvas)
sheet=Image.new('RGB',(640,1320),'#e7edf2')
for i,im in enumerate(imgs):sheet.paste(im,((i%2)*320,(i//2)*440))
sheet.save(base/'pose_contact_sheet.png'); print('Rendered',len(imgs),'poses')
