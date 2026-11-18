#!/usr/bin/env python3
"""Checks rendered pose silhouettes for major detached body pieces."""
from pathlib import Path
import cv2,sys
base=Path(__file__).parent
names=['pose_neutral.png','pose_arms_up.png','pose_march_left.png','pose_squat.png','pose_bend_left.png']
failed=[]
for name in names:
 p=base/name
 if not p.exists(): failed.append(f'missing preview {name}'); continue
 im=cv2.imread(str(p))
 if im is None: failed.append(f'cannot read {name}'); continue
 mask=(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)<245).astype('uint8')
 n,labels,stats,_=cv2.connectedComponentsWithStats(mask,8)
 areas=sorted([int(stats[i,cv2.CC_STAT_AREA]) for i in range(1,n) if stats[i,cv2.CC_STAT_AREA]>40],reverse=True)
 if not areas: failed.append(f'{name}: empty silhouette'); continue
 main=areas[0]; detached=sum(areas[1:]); ratio=detached/max(1,main)
 print(f'{name}: main={main}px detached={detached}px ({ratio:.2%})')
 if ratio>.015 or (len(areas)>1 and areas[1]>.01*main): failed.append(f'{name}: significant detached component')
if failed: print('FAIL\n'+'\n'.join(failed));sys.exit(1)
print('PASS: no significant detached body part in 5 rendered poses (small contour specks ignored)')
