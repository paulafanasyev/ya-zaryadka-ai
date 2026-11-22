# v1.18.2 — Pivot calibration audit / next rig pass

## Purpose
Prepare the existing full-body 2D puppet for a safe, layer-by-layer motion pass. This is a calibration/documentation stage; it does not redraw body artwork or claim seam-free motion.

## Basis
Coordinates and hierarchy below are copied from `docs/gurnov-2d/v1.3.0/assets/skeleton.json` (canvas 370×940). They are authored pivot values, **not visually re-measured joint centers**. The legacy `assets/gurnov-2d/gurnov_2d_rig_v03.svg` is a separate 420×760 prototype and must not be mixed with this skeleton without coordinate conversion.

## Pivot map (17 layers)
| Layer | Pivot (x,y) | Parent |
|---|---:|---|
| body_underlay | 186,430 | root |
| legL_thigh | 150,438 | root |
| legR_thigh | 230,438 | root |
| torso | 186,430 | root |
| neck | 196,180 | torso |
| head | 196,137 | neck |
| armL_upper | 111,181 | torso |
| armR_upper | 258,181 | torso |
| armL_fore | 76,333 | armL_upper |
| armR_fore | 312,333 | armR_upper |
| armL_hand | 66,425 | armL_fore |
| armR_hand | 332,425 | armR_fore |
| legL_shin | 144,645 | legL_thigh |
| legR_shin | 236,645 | legR_thigh |
| legL_foot | 139,842 | legL_shin |
| legR_foot | 244,845 | legR_shin |
| static_detail | 186,430 | root |

## Validation gates (executed against the source JSON)
- 17 layer entries and unique IDs — PASS.
- Every parent is root or references a layer ID — PASS.
- Every pivot is a finite numeric pair within 370×940 canvas — PASS.
- Z values are finite and unique — PASS.
- Source skeleton remains unchanged.

## Not proven / next
- Actual joint center alignment from image review.
- Rotation continuity, overlap cleanup, silhouette integrity and foot planting.
- Facial likeness 1:1.
- Browser/device runtime validation.

## Safe next motion order
1. Neck/head isolation (small yaw/tilt; no torso rotation).
2. Shoulder and upper arm.
3. Forearm/elbow bridge and hand.
4. Thigh, shin/knee and foot.
5. Exercise cycles only after seam/footplant checks pass.

No PR, merge, main change or APK build in this stage.
