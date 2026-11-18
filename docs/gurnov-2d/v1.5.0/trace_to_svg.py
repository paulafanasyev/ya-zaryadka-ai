#!/usr/bin/env python3
"""Deterministic edge-preserving reference-to-SVG path tracer. Source raster is build-time only."""
import argparse, pathlib, xml.etree.ElementTree as ET
import cv2, numpy as np

def trace(src, dst, colors=18, min_area=75, smooth=11):
    im=cv2.imread(str(src),cv2.IMREAD_COLOR)
    if im is None: raise SystemExit(f"Cannot open input: {src}")
    h,w=im.shape[:2]
    den=cv2.bilateralFilter(im,11,42,42)
    den=cv2.medianBlur(den,smooth if smooth%2 else smooth+1)
    data=den.reshape((-1,3)).astype(np.float32)
    criteria=(cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,45,.55)
    cv2.setRNGSeed(17)
    _,labels,centers=cv2.kmeans(data,colors,None,criteria,3,cv2.KMEANS_PP_CENTERS)
    lab=labels.reshape(h,w)
    white=np.all(im>242,axis=2).astype(np.uint8)
    flood=white.copy(); floodmask=np.zeros((h+2,w+2),np.uint8)
    for point in [(0,0),(w-1,0),(0,h-1),(w-1,h-1)]:
        if flood[point[1],point[0]]: cv2.floodFill(flood,floodmask,point,2)
    background=flood==2
    out=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">','<title>Vector-only illustration</title>','<rect width="100%" height="100%" fill="#fff"/>']
    total=0
    for ci in sorted(range(colors),key=lambda i:float(np.mean(centers[i]))):
        mask=(lab==ci).astype(np.uint8); mask[background]=0
        kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3))
        mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,kernel,iterations=1)
        n,cc,stats,_=cv2.connectedComponentsWithStats(mask,8)
        keep=np.zeros_like(mask)
        for j in range(1,n):
            if stats[j,cv2.CC_STAT_AREA]>=min_area: keep[cc==j]=255
        contours,_=cv2.findContours(keep,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        paths=[]
        for contour in contours:
            if cv2.contourArea(contour)<min_area: continue
            pts=cv2.approxPolyDP(contour,1.15,True).reshape(-1,2)
            if len(pts)<3: continue
            d='M '+' '.join((f'{x},{y}' if k==0 else f'L {x},{y}') for k,(x,y) in enumerate(pts))+' Z'
            paths.append(f'<path d="{d}"/>'); total+=1
        if paths:
            b,g,r=map(int,centers[ci]); color=f'#{r:02x}{g:02x}{b:02x}'
            out.append(f'<g fill="{color}" fill-rule="evenodd">{"".join(paths)}</g>')
    out.append('</svg>')
    pathlib.Path(dst).write_text('\n'.join(out),encoding='utf-8')
    ET.parse(dst)
    return total

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--input",required=True); p.add_argument("--output",required=True)
    p.add_argument("--colors",type=int,default=18); p.add_argument("--min-area",type=int,default=75)
    p.add_argument("--smooth",type=int,default=11)
    a=p.parse_args()
    print(f"Generated {trace(a.input,a.output,a.colors,a.min_area,a.smooth)} SVG paths")
