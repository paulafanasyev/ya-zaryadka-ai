# Gurnov 2D redraw candidate v1.23.0

**Status:** DRAFT_REVIEW_REQUIRED  
**Artifact:** [assets/gurnov-2d/redraw-candidate-v1.23.svg](../../../assets/gurnov-2d/redraw-candidate-v1.23.svg)

## What was added
- A new hand-built, layered SVG study with front and left-profile views.
- Separate facial construction for each view: head silhouette, silver hair, eyes/brows, nose, light moustache, pointed white goatee, neck and blue tracksuit collar.
- The study uses the supplied front reference photo `1000076531.jpg` and left-profile photo `1000076563.jpg` as visual references. It is not a photo cutout and does not reuse the rejected segmentation experiments.


## Layering limitation
The SVG currently has two view-level groups (`front-view` and `left-profile-view`). Facial features are separate vector elements, but they are **not yet isolated into independently transformable puppet layers**. Joint pivots and deformable mouth/eyelid shapes are not included in this model sheet.

## Current assessment
- The previous generic character is not replaced.
- The new SVG is a static model-sheet study, not a production avatar and not an animated turn.
- Facial shapes and hair are manually approximated. One-to-one likeness is **NOT PROVEN** and requires visual review and iteration against the originals.
- Full-body reconstruction, rig pivots, mouth shapes, blink timing and runtime integration remain pending.

## Validation
- SVG XML parsing: PASS.
- PNG rendering with CairoSVG: PASS.
- Front and left-profile groups: present.
- Browser, device and app-runtime validation: NOT RUN.
- User likeness acceptance: PENDING.

## Next work
1. Compare face width, forehead/hairline, eye spacing, nose projection, moustache and goatee silhouette against the source photos.
2. Correct the front/profile geometry from review feedback and make the views anatomically consistent.
3. Only after head approval, reconstruct the full-body blue tracksuit model and prepare the 2D puppet layers and joints.

No PR was created, no merge was performed, no production files or `main` were changed, and no APK was built.
