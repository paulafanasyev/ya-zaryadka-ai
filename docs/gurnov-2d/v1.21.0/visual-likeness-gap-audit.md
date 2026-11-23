# Gurnov 2D — visual likeness gap audit v1.21.0

Date: 2026-11-23
Branch: `feat/gurny-2d-puppet-animation`
Reference assets inspected from the user's saved Library:
- `1000076531.jpg` — frontal full/upper-body reference in blue tracksuit.
- `1000075557.jpg` — portrait reference in white/red jacket.
- `1000076563.jpg` — left-facing profile reference in blue tracksuit.
- `Gurnov_2D_character_front.png` — current full-body illustrated character.

## Finding

**NOT ACCEPTED for likeness / NOT PROVEN 1:1.** Direct visual comparison shows material discrepancies between the current illustration and the supplied photographs:

1. Face silhouette: illustration is broader and more youthful; the reference has a narrower, longer, older face with more pronounced age structure.
2. Hair: illustration has a high, sculpted swept-back hairstyle; the reference hair is flatter, finer, and more naturally receded.
3. Eyes and brows: illustration has larger, more expressive eyes and heavier/darker brows; the reference has smaller, more relaxed eyes and lighter brows.
4. Nose and mouth: the illustrated nose/mouth proportions and smile do not reproduce the neutral reference expression.
5. Facial hair: the illustration's beard is fuller, brighter white, and more geometrically rounded; the reference beard/moustache is thinner, longer, and less symmetrical.
6. Body: illustration has a broad, athletic torso and thick limbs; the reference has a noticeably slimmer, older build and different shoulder/waist proportions.
7. Clothing: blue tracksuit is directionally similar, but seams, collar, chest emblem and fabric fit still require reference-based redraw.

The existing 2D art is therefore a style/concept approximation, not an accepted likeness. Existing facial-expression runtime only animates layers of that approximation and cannot compensate for incorrect underlying drawing geometry.

## Required correction order

1. Redraw head silhouette and facial landmarks against the frontal photograph; preserve age, hairline, eye spacing, nose length, mouth width, moustache and beard shape.
2. Build profile silhouette from `1000076563.jpg`; do not mirror the frontal head to fake a profile.
3. Redraw torso, shoulder slope, waist, arm and leg volumes from the blue-tracksuit reference.
4. Rework tracksuit collar, piping, chest badge and trouser/shoe details.
5. Only after visual approval, re-rig joints and re-test the six-pose/GIF motion cycle for seams and deformation.
6. Keep expression runtime isolated until the corrected face passes front/profile review.

## Evidence boundary

- VERIFIED: the listed Library images and current illustrated front PNG were opened and visually compared in this review.
- VERIFIED: the current front illustration visibly differs in face age/shape, facial hair, hair, build and clothing details.
- NOT PROVEN: pixel-level landmark measurements, calibrated front/profile turnaround, motion deformation quality, browser acceptance, Android/device acceptance, 1:1 likeness.
- NOT RUN: no image-generation or redraw operation was applied in this audit; no existing source artwork was destructively changed.
- SAFETY: production head/stage unchanged; `main` unchanged; no PR, merge or APK.

## Acceptance gate

Do not promote the candidate, open a PR, merge, or build an APK until a side-by-side human review confirms that the corrected neutral front and profile resemble the reference person, followed by motion-cycle review.
