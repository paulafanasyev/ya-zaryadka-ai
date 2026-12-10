from pathlib import Path
import argparse, json, math, re, xml.etree.ElementTree as ET

parser=argparse.ArgumentParser()
parser.add_argument('--svg',type=Path)
parser.add_argument('--preview',type=Path)
args=parser.parse_args()

root=Path(__file__).resolve().parent
repo_root=root.parents[2]
candidates=[args.svg,repo_root/'assets/gurnov-2d/gurnov-fullbody-puppet-v1.24.svg',root/'gurnov-fullbody-puppet-v1.24.svg']
svg_path=next((p for p in candidates if p and p.exists()),None)
if svg_path is None:
    raise SystemExit('SVG not found; pass --svg PATH')

html_path=args.preview or root/'preview.html'
svg_text=svg_path.read_text(encoding='utf-8')
html_text=html_path.read_text(encoding='utf-8')
svg_root=ET.parse(svg_path).getroot()
ids=re.findall(r'\bid="([^"]+)"',svg_text)

required=[
    'upperBody','torso','headArt','head','face','hairLayer','neck','eyes','nose','moustache','mouth','goatee',
    'armL','upperArmL','forearmL','handL','armR','upperArmR','forearmR','handR',
    'legL','thighL','shinL','shoeL','legR','thighR','shinR','shoeR'
]
missing=[name for name in required if name not in ids]
checks={
    'svg_xml_parse':True,



    'unique_ids':len(ids)==len(set(ids)),
    'required_independent_layers':not missing,
    'pivot_transitions':all(v in svg_text for v in [
        'transform-origin:133px 246px','transform-origin:287px 246px',
        'transform-origin:94px 374px','transform-origin:326px 374px',
        'transform-origin:180px 424px','transform-origin:240px 424px',
        'transform-origin:174px 565px','transform-origin:246px 565px',
        'transform-origin:210px 426px','transform-origin:210px 190px'
    ]),
    'motion_modes':all(('mode-'+n) in svg_text and ('data-mode="'+n+'"') in html_text
                       for n in ['idle','arms','warmup','march','sidebend','squat']),
    'motion_keyframes':all(('@keyframes '+n) in svg_text
                           for n in ['breathe','head-settle','blink','warm-left','warm-right','march-left','march-right','knee-left','knee-right','bend']),
    'pause_control':'id="pause"' in html_text and '.paused *{animation-play-state:paused!important}' in svg_text,
    'reduced_motion':'prefers-reduced-motion:reduce' in svg_text,
    'no_video_embedding':'<video' not in html_text.lower() and '.mp4' not in html_text.lower(),
    'no_3d_runtime':all(token not in svg_text.lower() for token in ['three.js','webgl','<canvas'])
}

# Canonical user reference: fuller white beard, restrained zip collar, round red/gold/blue emblem.
checks.update({
    'full_white_beard_candidate': 'M181 183 Q194 197 210 197 Q226 197 239 183' in svg_text,
    'head_scale_recalibrated': 'translate(42 38) scale(.8)' in svg_text,
    'short_neck_transition': 'M194 178 Q210 184 226 178 L230 216' in svg_text,
    'no_oversized_white_sailor_collar': 'M176 218 L210 254 L244 218' not in svg_text,
    'round_colored_chest_emblem': 'fill="#d94d3d"' in svg_text and 'fill="#1d5d9b"' in svg_text,
    'no_unrelated_badge_text': '>СССР<' not in svg_text,
    'double_sleeve_piping': svg_text.count('class="piping"/>') >= 4
})

# Validate that the rig graph is a complete, acyclic mirror of the SVG DOM.
rig_path=root/'rig.json'
rig=json.loads(rig_path.read_text(encoding='utf-8'))
svg_namespace='{http://www.w3.org/2000/svg}'
svg_groups={element.get('id'):element for element in svg_root.iter(svg_namespace+'g') if element.get('id')}
actual_parent={}
for parent in svg_groups.values():
    for child in list(parent):
        if child.tag == svg_namespace+'g' and child.get('id'):
            actual_parent[child.get('id')]=parent.get('id')

root_name=rig.get('root')
layers=rig.get('layers',{})
parent_by_child={}
duplicate_children=[]
for parent,children in layers.items():
    if not isinstance(children,list):
        duplicate_children.append(parent)
        continue
    for child in children:
        if child in parent_by_child:
            duplicate_children.append(child)
        parent_by_child[child]=parent

group_ids=set(svg_groups)
layer_group_ids=set(layers)-{root_name}
missing_groups=sorted(group_ids-layer_group_ids)
extra_groups=sorted(layer_group_ids-group_ids)
parent_mismatches=[]
for node in sorted(group_ids):
    declared_parent=parent_by_child.get(node)
    actual=actual_parent.get(node)
    if declared_parent is None:
        parent_mismatches.append({'node':node,'declared':None,'actual':actual})
    elif declared_parent==root_name:
        if node in actual_parent:
            parent_mismatches.append({'node':node,'declared':declared_parent,'actual':actual})
    elif actual!=declared_parent:
        parent_mismatches.append({'node':node,'declared':declared_parent,'actual':actual})

root_children=set(layers.get(root_name,[]))
top_level={node for node in group_ids if node not in actual_parent}
cycle_errors=[]
for start in group_ids:
    current=start
    seen=set()
    while current!=root_name:
        if current in seen:
            cycle_errors.append(start)
            break
        seen.add(current)
        current=parent_by_child.get(current)
        if current is None:
            cycle_errors.append(start)
            break

joints=rig.get('joints',{})
joint_reference_errors=[]
pivot_errors=[]
view_box=[float(value) for value in svg_root.get('viewBox','').replace(',',' ').split()]
if len(view_box)!=4:
    pivot_errors.append('invalid SVG viewBox')
else:
    x0,y0,width,height=view_box
for joint_name,joint in joints.items():
    if joint.get('node') not in group_ids or joint.get('parent') not in layers:
        joint_reference_errors.append(joint_name)
    pivot=joint.get('pivot')
    if not isinstance(pivot,list) or len(pivot)!=2:
        pivot_errors.append(joint_name+': invalid pivot')
        continue
    try:
        x,y=map(float,pivot)
    except (TypeError,ValueError):
        pivot_errors.append(joint_name+': non-numeric pivot')
        continue
    if not all(math.isfinite(value) for value in (x,y)):
        pivot_errors.append(joint_name+': non-finite pivot')
        continue
    if len(view_box)==4 and not (x0<=x<=x0+width and y0<=y<=y0+height):
        pivot_errors.append(joint_name+': pivot outside viewBox')
        continue
    x_text=format(x,'g')
    y_text=format(y,'g')
    if not re.search(rf'transform-origin:\s*{re.escape(x_text)}px\s+{re.escape(y_text)}px',svg_text):
        pivot_errors.append(joint_name+': pivot not bound to SVG transform-origin')

checks.update({
    'rig_root_declared':root_name in layers and root_name not in group_ids,
    'rig_layer_graph_complete':not missing_groups and not extra_groups and set(parent_by_child)==group_ids and not duplicate_children,
    'rig_parentage_matches_svg_dom':not parent_mismatches and root_children==top_level,
    'rig_graph_acyclic':not cycle_errors,
    'rig_joint_references_valid':not joint_reference_errors,
    'rig_joint_pivots_match_svg':not pivot_errors
})
rig_summary={
    'root':root_name,
    'svg_group_count':len(group_ids),
    'mapped_group_count':len(parent_by_child),
    'joint_count':len(joints),
    'root_children':sorted(root_children),
    'top_level_svg_groups':sorted(top_level),
    'missing_groups':missing_groups,
    'extra_groups':extra_groups,
    'parent_mismatches':parent_mismatches,
    'cycle_errors':cycle_errors,
    'joint_reference_errors':joint_reference_errors,
    'pivot_errors':pivot_errors
}

report={
    'version':'1.24.0',
    'checks':checks,
    'missing_layers':missing,
    'svg_id_count':len(ids),
    'rig':rig_summary,
    'status':'PASS' if all(checks.values()) else 'FAIL'
}
(root/'test-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
if not all(checks.values()):
    raise SystemExit(1)
