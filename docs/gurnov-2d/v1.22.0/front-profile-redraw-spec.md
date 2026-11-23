# Gurnov 2D — front/profile redraw specification v1.22.0

Date: 2026-11-23
Branch: `feat/gurny-2d-puppet-animation`

## Source references re-opened

- `1000076531.jpg` — frontal neutral portrait in the blue jacket.
- `1000076563.jpg` — true left-facing profile in the same jacket.
- `1000075557.jpg` — supplementary frontal portrait with the white/red jacket.
- Existing concept: `Gurnov_2D_character_front.png`.

A visual landmark guide was prepared from the original front and profile photographs. It marks approximate hairline, eye/brow line, nose tip, mouth, goatee tip, face edges, ear center, chin, jaw/neck. These are manual visual anchors, not biometric measurements or a calibrated face mesh.

## Front drawing constraints

- Keep the narrow, mature face and naturally receded silver hairline; do not add height/volume to the hairstyle.
- Preserve the actual eye size, relaxed eyelids, brow position and eye spacing.
- Keep the nose narrow and the mouth neutral; do not add a broad smile.
- Preserve the sparse grey moustache and distinct pointed white goatee; do not replace it with a rounded full beard.
- Keep age lines and under-eye structure subtle but visible; do not rejuvenate or beautify.

## Profile drawing constraints

- Draw from the actual left-facing profile reference; do not mirror the front view or synthesize a three-quarter view.
- Match forehead slope, nose projection, upper-lip/moustache profile, chin and goatee projection independently.
- Preserve ear position, crown/hairline and the back-of-head contour.
- Keep the raised blue collar and thin white piping as separate garment shapes.

## Layer/rig plan

1. Draw front head silhouette, hair, face skin, brows, eyes, nose, moustache, mouth and goatee as independent vector layers.
2. Draw a separate profile head, not a transformed front head.
3. Define neck and collar overlaps so head turns do not expose gaps.
4. Rebuild body silhouette from the actual source proportions before connecting the head to the full-body puppet.
5. Re-rig only after front/profile human visual review; then test blink, expressions, head turns and the full pose cycle for seams.

## Current evidence

- VERIFIED: source front and profile photographs were reopened and compared; the landmark guide was generated from those exact images.
- VERIFIED: the current concept differs materially from the source and is not accepted as a likeness.
- NOT PROVEN: a clean hand-redrawn front/profile vector head, calibrated landmark coordinates, seamless turn, 1:1 likeness, full-body proportions, browser/device acceptance.
- NOT DONE: this revision does not replace the current puppet artwork. The photo-derived stylization experiment was rejected as unsuitable for production because background segmentation and edge artifacts remain.
- Guardrails: no production-head change, no stage integration, no `main` update, no PR/merge, no APK.

## Acceptance gate

A hand-redrawn front and true profile must be reviewed side by side with the original photographs. Only after explicit visual acceptance may the team proceed to head-turn rigging and body integration.
