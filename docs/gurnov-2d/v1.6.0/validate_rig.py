#!/usr/bin/env python3
import sys,xml.etree.ElementTree as ET
from pathlib import Path
SVG=Path(__file__).with_name('gurnov-puppet.svg');JS=Path(__file__).with_name('puppet.js');HTML=Path(__file__).with_name('index.html')
NS={'s':'http://www.w3.org/2000/svg'}
required={'torso','neck','head','arm_left_upper','arm_right_upper','arm_left_forearm','arm_right_forearm','hand_left','hand_right','pelvis','leg_left_thigh','leg_right_thigh','leg_left_shin','leg_right_shin','foot_left','foot_right','static_detail'}
root=ET.parse(SVG).getroot();groups={e.get('id'):e for e in root.findall('s:g',NS)};errors=[]
missing=required-groups.keys()
if missing:errors.append('missing rig groups: '+', '.join(sorted(missing)))
for name in required&groups.keys():
 p=groups[name].get('data-pivot')
 if not p or len(p.split(','))!=2:errors.append(f'{name}: missing pivot')
for node in root.iter():
 tag=node.tag.rsplit('}',1)[-1]
 if tag in {'image','foreignObject','script'}:errors.append('forbidden SVG element '+tag)
 for k,v in node.attrib.items():
  if k.lower().endswith('href') or k.lower()=='src':errors.append(f'external resource attr {k}={v}')
paths=len(root.findall('.//s:path',NS))
if paths<250:errors.append(f'not enough vector paths: {paths}')
js=JS.read_text();html=HTML.read_text()
for phrase in ['function attach','matrixMultiply','rotationAbout','playSequence','requestAnimationFrame']:
 if phrase not in js:errors.append('puppet.js missing '+phrase)
if 'Gurnov2D.attach' not in html:errors.append('index does not attach SVG')
if errors:print('FAIL\n'+'\n'.join(errors));sys.exit(1)
print(f'PASS: {len(required)} rig groups, {paths} vector paths, pivots present, no raster/video embeds or external refs')
print('PASS: hierarchical matrix runtime and controls wiring present')
