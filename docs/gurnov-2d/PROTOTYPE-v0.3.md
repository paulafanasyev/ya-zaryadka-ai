# Gurnov 2D puppet — v0.3 progress

Branch: `feat/gurny-2d-puppet-animation`

## Work completed
- Added `assets/gurnov-2d/gurnov_2d_rig_v03.svg`.
- Rig has separately addressable SVG groups for head, neck, torso, upper arms, forearms, hands, thighs and shins.
- Prepared local preview with idle, arm raise, march-in-place and pause controls.
- Packaged source and preview as `Gurnov_2D_rig_prototype_v0.3.zip`.

## Verification
- SVG XML parse: PASS.
- 20 SVG IDs, all unique: PASS.
- Required articulated groups present: PASS.
- Preview JavaScript `node --check`: PASS.
- ZIP integrity test: PASS.
- Chromium headless screenshot: NOT PROVEN; browser process did not finish in the runtime.
- Likeness against original Gurnov photos: NOT PROVEN.
- Seam-free motion and Android integration: NOT PROVEN.

## Next
Improve the portrait and body proportions against the original photos, refine elbow/knee deformations, then create independent exercise cycles and a neutral presenter idle. No APK build, no merge to main, no PR merge without explicit approval.
