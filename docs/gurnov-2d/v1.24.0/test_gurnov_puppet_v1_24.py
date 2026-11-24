from pathlib import Path
import argparse, json, re, xml.etree.ElementTree as ET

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
ET.parse(svg_path)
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
report={
    'version':'1.24.0',
    'checks':checks,
    'missing_layers':missing,
    'svg_id_count':len(ids),
    'status':'PASS' if all(checks.values()) else 'FAIL'
}
(root/'test-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
if not all(checks.values()):
    raise SystemExit(1)
