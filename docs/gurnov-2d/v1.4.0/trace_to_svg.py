#!/usr/bin/env python3
"""Trace an existing Gurnov 2D drawing into editable SVG path groups.

The PNG is an input reference only. Runtime output is SVG paths; no PNG/video
is referenced by the generated HTML player.
Requires: opencv-python, numpy.
"""
from pathlib import Path
import argparse, json
import cv2
import numpy as np

REGIONS = {
 "head":[(306,28),(457,28),(472,198),(429,226),(330,220),(294,172)],
 "neck":[(338,180),(431,180),(448,255),(326,255)],
 "torso":[(270,188),(497,188),(562,506),(541,529),(224,529),(204,500)],
 "arm_left_upper":[(248,213),(333,224),(322,400),(292,520),(226,502),(205,370)],
 "arm_left_forearm":[(211,390),(296,407),(281,538),(245,580),(214,551),(202,485)],
 "hand_left":[(211,493),(273,500),(267,616),(224,611),(203,567)],
 "arm_right_upper":[(430,224),(520,220),(565,380),(561,504),(499,520),(466,400)],
 "arm_right_forearm":[(492,399),(566,388),(585,508),(567,552),(534,580),(501,540)],
 "hand_right":[(508,500),(573,493),(579,568),(553,614),(514,606)],
 "pelvis":[(286,480),(486,480),(497,552),(281,552)],
 "leg_left_thigh":[(283,520),(390,525),(391,716),(366,765),(286,752),(276,642)],
 "leg_right_thigh":[(382,520),(487,520),(499,650),(483,758),(411,767),(389,711)],
 "leg_left_shin":[(284,700),(379,700),(372,890),(340,923),(285,889),(274,804)],
 "leg_right_shin":[(393,700),(486,700),(494,890),(450,923),(399,890),(384,804)],
 "foot_left":[(265,867),(368,870),(383,987),(254,991),(244,951)],
 "foot_right":[(398,867),(494,870),(510,988),(382,992),(381,951)]
}

def trace(src: Path, svg_path: Path, manifest_path: Path, colors=36):
    bgr=cv2.imread(str(src))
    if bgr is None: raise ValueError(f"Cannot read {src}")
    h,w=bgr.shape[:2]
    if (w,h)!=(768,1024):
        raise ValueError(f"Expected 768x1024 reference, got {w}x{h}")
    rgb=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB)
    foreground=(rgb.min(axis=2)<245).astype(np.uint8)
    pixels=rgb[foreground>0].reshape(-1,3).astype(np.float32)
    rng=np.random.default_rng(12)
    sample=pixels[rng.choice(len(pixels),min(100000,len(pixels)),replace=False)]
    _,_,palette=cv2.kmeans(sample,colors,None,
        (cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,40,.8),
        3,cv2.KMEANS_PP_CENTERS)
    palette=np.uint8(palette)
    flat=rgb.reshape(-1,3).astype(np.int16)
    dist=((flat[:,None,:]-palette[None,:,:].astype(np.int16))**2).sum(2)
    labels=dist.argmin(1).reshape(h,w)
    svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 1024">',
         '<title>Gurnov SVG puppet</title>']
    regions=[]
    for name,polygon in REGIONS.items():
        region=np.zeros((h,w),np.uint8)
        cv2.fillPoly(region,[np.asarray(polygon,np.int32)],255)
        paths=[]
        for index,color in enumerate(palette):
            bitmap=((labels==index)&(region>0)&(foreground>0)).astype(np.uint8)*255
            contours,_=cv2.findContours(bitmap,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
            for contour in contours:
                if cv2.contourArea(contour)<5: continue
                points=cv2.approxPolyDP(contour,
                    max(.45,cv2.arcLength(contour,True)*.0009),True).reshape(-1,2)
                if len(points)<3: continue
                d="M "+" ".join(
                    (f"{x},{y}" if i==0 else f"L {x},{y}")
                    for i,(x,y) in enumerate(points))+" Z"
                fill="#%02x%02x%02x"%tuple(map(int,color))
                paths.append(f'<path d="{d}" fill="{fill}"/>')
        pivot=[sum(x for x,y in polygon)//len(polygon),
               sum(y for x,y in polygon)//len(polygon)]
        svg.append(f'<g id="{name}" data-pivot="{pivot[0]},{pivot[1]}">')
        svg.extend(paths); svg.append('</g>')
        regions.append({"id":name,"pivot":pivot,"path_count":len(paths)})
    svg.append('</svg>')
    svg_path.parent.mkdir(parents=True,exist_ok=True)
    svg_path.write_text("\n".join(svg),encoding="utf-8")
    manifest={"version":"1.4.0","format":"SVG path elements",
      "runtime_raster_assets":False,"runtime_video_assets":False,
      "regions":regions,
      "limitations":["Automatic trace of supplied drawing, not a hand-redrawn portrait",
       "Face likeness to original photographs is NOT PROVEN",
       "Joint pivots are initial estimates and require visual calibration"]}
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf-8")
    return manifest

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--source",required=True,type=Path)
    p.add_argument("--svg",default=Path("gurnov-puppet.svg"),type=Path)
    p.add_argument("--manifest",default=Path("manifest.json"),type=Path)
    p.add_argument("--colors",default=36,type=int)
    a=p.parse_args()
    result=trace(a.source,a.svg,a.manifest,a.colors)
    print(json.dumps(result,ensure_ascii=False,indent=2))
