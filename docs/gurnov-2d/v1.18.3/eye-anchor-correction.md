# v1.18.3 — approximate photo-anchor eye spacing pass

## Scope
A standalone SVG candidate refinement only. Production head, stage, frame animation, and app integration remain unchanged.

## Reference evidence
- Front photo: `1000076531.jpg`, 1152×1536.
- Photo face bbox from v1.18.1 coarse detector: `[362,374,371,371]`.
- Approximate selected eye centers: `(483.5,530.5)` and `(610,529)`.
- Normalized face anchors: `(0.327763,0.421833)` and `(0.667116,0.417789)`; source detection is approximate, not landmark ground truth.

## Candidate vector correction
- Candidate face bounds used for this pass: x=344…424 (80 units; approximate path bounds).
- Prior vector eye centers: x=371 and x=401 (gap 30; normalized gap ≈0.375).
- New centers: x=370 and x=397 (gap 27; normalized gap ≈0.338).
- Left eye moved 1 SVG unit left; right eye moved 4 SVG units left. Brows, eyelid/eye contours, pupils, and nearby under-eye strokes moved with the corresponding eye.

This is a proportional correction against approximate photo anchors, not a complete facial redraw. Hairline, head-width mapping, profile shape, cheek/beard boundary, age folds, and expression still require artist review.

## Verification
- SVG remains vector-only, 30 paths, 3 unique local gradient IDs; no raster, video, or foreignObject.
- Static anchor assertions added to the candidate test.
- No runtime integration or visual browser acceptance in this pass.

## Status
- **VERIFIED:** reference files are present in Library; vector eye geometry is changed in the candidate and static checks pass.
- **NOT PROVEN:** visual likeness 1:1, full 18-photo archive, browser/runtime acceptance, joint/seam quality.
- Production head is not replaced. No main changes, PR, merge, or APK.
