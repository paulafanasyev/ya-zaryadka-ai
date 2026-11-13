# Gurnov 2D puppet — prototype v0.2

Branch: `feat/gurny-2d-puppet-animation`

## Verified source inventory
The Library contains and the prototype archive was inspected:
- `Gurnov_2D_prototype_v0.1.zip`
- `Gurnov_2D_character_front.png`
- `Gurnov_2D_character_pose_sheet.png`
- `Gurnov_2D_arm_warmup_demo.gif` (8 frames)
- `Gurnov_2D_arm_warmup_demo.mp4` (768x1024, 25 fps, approx. 4.9 s)

The v0.1 README explicitly says likeness against the original photo archive is NOT VERIFIED.

## v0.2 work artifact
A standalone SVG puppet prototype was created with separately addressable groups:
`head`, `neck`, `torso`, `leftArm`, `rightArm`, `legs`.
A local HTML preview provides a browser test harness and pause control. The deliverable is attached to the development conversation as `Gurnov_2D_rig_prototype_v0.2.zip`.

## Acceptance and limits
- Direction is strictly hand-drawn 2D; no 3D.
- Existing clips are references for motion only, not substitutes for a frame-based puppet.
- Current SVG is a technical rig scaffold, NOT a likeness-approved final design.
- Original photo archive still needs to be compared; do not claim facial similarity is verified.
- Next: replace placeholder geometry with photo-checked artwork, add joint pivots/deformation, then build discrete exercise loops and a neutral presenter idle.
- Do not build APK, merge, or change `main` without explicit user approval.
