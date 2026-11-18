#!/usr/bin/env python3
"""Build anatomical SVG layers from supplied 2D drawing; raster is compile-time input only."""
import argparse,pathlib,xml.etree.ElementTree as ET
import cv2,numpy as np
from refine_head import refine
NS='http://www.w3.org/2000/svg'; ET.register_namespace('',NS)
LAYERS=[
('foot_left',(302,884),[(248,848),(387,850),(394,1018),(245,1018)]),
('foot_right',(433,884),[(380,848),(521,850),(527,1018),(380,1018)]),
('leg_left_shin',(322,700),[(275,675),(383,675),(383,914),(275,914)]),
('leg_right_shin',(434,700),[(381,675),(500,675),(500,914),(381,914)]),
('leg_left_thigh',(322,520),[(270,493),(390,493),(383,744),(274,744)]),
('leg_right_thigh',(447,520),[(380,493),(505,493),(500,744),(380,744)]),
('pelvis',(387,516),[(265,454),(505,454),(510,574),(265,574)]),
('torso',(383,486),[(270,196),(495,196),(524,325),(506,493),(488,528),(276,528),(258,493),(246,325)]),
('arm_left_upper',(257,238),[(250,204),(309,216),(330,304),(309,421),(289,451),(212,438),(198,380),(214,280)]),
('arm_left_forearm',(221,401),[(198,382),(289,393),(299,512),(277,562),(213,558),(190,486)]),
('hand_left',(215,535),[(194,508),(278,507),(285,632),(202,637),(184,577)]),
('arm_right_upper',(511,238),[(493,204),(552,216),(588,280),(604,380),(583,438),(506,451),(485,421),(464,304)]),
('arm_right_forearm',(585,401),[(506,393),(597,382),(605,486),(582,558),(518,562),(496,512)]),
('hand_right',(591,535),[(518,507),(602,508),(612,577),(594,637),(511,632)]),
('neck',(385,211),[(352,164),(418,164),(431,249),(345,249)]),
('head',(381,194),[(310,24),(458,24),(466,218),(304,218)])
]
def poly_mask(image_shape,polygon):
    m=np.zeros(image_shape[:2],np.uint8);cv2.fillPoly(m,[np.array(polygon,np.int32)],255);return m
def image_to_svg(src,dst,colors=16,min_area=80,smooth=9):
    im=cv2.imread(str(src),cv2.IMREAD_COLOR)
    if im is None: raise SystemExit(f'Cannot read {src}')
    h,w=im.shape[:2];den=cv2.bilateralFilter(im,9,36,36);den=cv2.medianBlur(den,smooth if smooth%2 else smooth+1)
    data=den.reshape((-1,3)).astype(np.float32);cv2.setRNGSeed(17)
    criteria=(cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,55,.45)
    _,labels,centers=cv2.kmeans(data,colors,None,criteria,3,cv2.KMEANS_PP_CENTERS);lab=labels.reshape(h,w)
    near_white=(np.min(im,axis=2)>242).astype(np.uint8);flood=near_white.copy();fm=np.zeros((h+2,w+2),np.uint8)
    for pt in [(0,0),(w-1,0),(0,h-1),(w-1,h-1),(w//2,0),(w//2,h-1),(0,h//2),(w-1,h//2)]:
        if flood[pt[1],pt[0]]==1:cv2.floodFill(flood,fm,pt,2)
    bg=flood==2
    root=ET.Element(f'{{{NS}}}svg',{'viewBox':f'-64 -20 {w+128} {h+40}','width':str(w),'height':str(h),'role':'img','aria-label':'Гурнов — программный 2D-векторный персонаж'})
    ET.SubElement(root,f'{{{NS}}}title').text='Гурнов — анатомический SVG rig'
    ET.SubElement(root,f'{{{NS}}}rect',{'width':'100%','height':'100%','fill':'#fff'})
    kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3));total=0
    for name,pivot,polygon in LAYERS:
        group=ET.SubElement(root,f'{{{NS}}}g',{'id':name,'data-pivot':f'{pivot[0]},{pivot[1]}'})
        region=poly_mask(im.shape,polygon)>0
        for ci in range(colors):
            maskc=((lab==ci)&region&(~bg)).astype(np.uint8)
            maskc=cv2.morphologyEx(maskc,cv2.MORPH_CLOSE,kernel,iterations=1)
            n,cc,stats,_=cv2.connectedComponentsWithStats(maskc,8);keep=np.zeros_like(maskc)
            for j in range(1,n):
                if stats[j,cv2.CC_STAT_AREA]>=min_area:keep[cc==j]=255
            contours,hier=cv2.findContours(keep,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
            if not contours:continue
            b,g,r=map(int,centers[ci]);color=f'#{r:02x}{g:02x}{b:02x}'
            for idx,cnt in enumerate(contours):
                if hier[0][idx][3]!=-1 or cv2.contourArea(cnt)<min_area:continue
                pts=cv2.approxPolyDP(cnt,1.0,True).reshape(-1,2)
                if len(pts)<3:continue
                d='M '+' '.join((f'{x},{y}' if k==0 else f'L {x},{y}') for k,(x,y) in enumerate(pts))+' Z'
                child=hier[0][idx][2]
                while child!=-1:
                    hp=cv2.approxPolyDP(contours[child],1.0,True).reshape(-1,2)
                    if len(hp)>=3:d+=' M '+' '.join((f'{x},{y}' if k==0 else f'L {x},{y}') for k,(x,y) in enumerate(hp))+' Z'
                    child=hier[0][child][0]
                ET.SubElement(group,f'{{{NS}}}path',{'d':d,'fill':color,'fill-rule':'evenodd'});total+=1
    ET.SubElement(root,f'{{{NS}}}g',{'id':'static_detail','data-pivot':'383,406'})
    tmp=pathlib.Path(dst);tmp.parent.mkdir(parents=True,exist_ok=True);ET.ElementTree(root).write(tmp,encoding='utf-8',xml_declaration=True)
    clean=tmp.with_suffix('.clean.svg');refine(tmp,clean);clean.replace(tmp)
    return total
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--input',required=True);ap.add_argument('--output',required=True)
    ap.add_argument('--colors',type=int,default=16);ap.add_argument('--min-area',type=int,default=80);ap.add_argument('--smooth',type=int,default=9)
    a=ap.parse_args();print('Generated anatomical vector paths:',image_to_svg(a.input,a.output,a.colors,a.min_area,a.smooth))
