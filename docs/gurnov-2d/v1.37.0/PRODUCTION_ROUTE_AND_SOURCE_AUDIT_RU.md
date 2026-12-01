# Gurnov 2D — audit production route v1.37.0

Date: 2026-12-01  
Branch: `feat/gurny-2d-puppet-animation`

## Correction to the previous status

The previous chat response showed generic image-search illustrations in place of the user's Library assets. Those were not the user's photographs or the existing character files and must not be treated as references. No new image has been generated or substituted into the repository in this audit. The actual Library images were opened and inspected below.

## Reused Library references — visually inspected

- `1000076531.jpg` — frontal photograph, blue tracksuit; moustache and distinct white chin beard/goatee.
- `1000076563.jpg` — left profile photograph; hairline, forehead/nose projection, moustache, chin beard and neck profile.
- `1000075557.jpg` — three-quarter portrait; confirms face shape, eye/brow placement and moustache/goatee separation.
- `Gurnov_2D_character_front.png` — existing full-body illustration, retained as outfit/silhouette reference, not a final face likeness.
- `Gurnov_2D_character_pose_sheet.png` — existing nine-pose sheet, retained as movement/pose reference.

Important likeness correction: the real references show a moustache and a distinct, substantial white chin beard/goatee. Do not simplify this into a tiny pointed goatee, and do not extend it into a solid full-cheek beard. Keep the blue zip tracksuit, white piping, chest emblem, swept-back grey hair, narrow moustache and broad chin beard. Final pixel-level likeness remains pending.

Other existing assets found in Library include `Gurnov_2D_prototype_v0.1.zip`, `Gurnov_2D_arm_warmup_demo.mp4`, `Gurnov_2D_arm_warmup_demo.gif`, `Gurnov_2D_rig_prototype_v0.3.zip`, `Gurnov_2D_clean_pose_cycle_v0.5.zip`, `gurnov_2d_pose_cycle.gif`, `1000077198.mp4`, `motion_contact_sheet.jpg`, and additional portrait photographs. They remain references/source assets; this change does not copy video into the avatar runtime.

## Production-route findings

Verified from the current branch files:

1. `web-app/index.html` loads `gurny-2d-stage.js` and does not load `avatar-stage.js`.
2. `gurny-2d-stage.js` loads `gurnov-puppet.svg.gz.b64`, the three SVG head views, and attaches `window.Gurnov2D` from the 2D puppet runtime.
3. Exercise sequences are sent to `window.Gurnov2D.playSequence(...)`; source MP4/GIF is not played by the stage.
4. The three active head assets are vector SVGs with addressable rig groups. The stage parses them as SVG and rejects embedded raster/video/foreignObject content.
5. A separate legacy `avatar-stage.js` remains in the repository and imports Three.js plus the legacy photo-projection model. It is not loaded by the inspected production `web-app/index.html`. Do not confuse that orphaned/legacy implementation with the active SVG stage. A repository-wide reference audit is still needed before deleting legacy files.

## New guardrail

Added `scripts/gurnov-2d/check-2d-production-path.mjs`. It checks that the production entrypoint stays on the SVG 2D stage, does not load the legacy Three.js stage or source video, and that the existing head SVGs remain vector-only with rig layers.

The guardrail source is committed, but the new script has **not yet been executed in the repository CI**. Static assertions against the fetched current source were evaluated in this session: production index -> 2D stage, no legacy 3D script in index, no Three.js import in 2D stage, compressed SVG puppet source, 2D choreography call, no MP4 playback, and presence of puppet/face runtime — all passed.

## Evidence status

### VERIFIED
- The named Library photographs and existing full-body/pose-sheet images were opened and visually inspected.
- The active production entrypoint loads the 2D SVG stage.
- The inspected 2D stage does not import Three.js and does not play MP4.
- Full-body puppet source is a compressed SVG asset; head views are standalone SVG assets.
- A repository guardrail was added on this branch.

### NOT PROVEN
- 1:1 facial likeness and exact body proportions.
- Desktop/mobile browser visual runtime and Android runtime.
- Full-body joint deformation quality, seam-free motion and every exercise cycle.
- Repository-wide absence of legacy 3D references outside the inspected production entrypoint.
- GitHub Actions execution of the newly added guardrail.

## Next work
- Run the new guardrail in CI and trace all references to the legacy 3D file before any removal.
- Compare active front SVG facial silhouette and beard/moustache geometry against the actual Library photographs; correct only the existing SVG paths, not by pasting photos or video.
- Continue full-body rig joint and pose-cycle verification using the existing sprite and motion references.

No main-branch change, PR merge, APK build, or video substitution was performed.
