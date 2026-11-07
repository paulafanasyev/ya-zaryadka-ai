# Gurny Avatar — Locked Reference Set

## Primary appearance source

- Yandex Disk: https://disk.yandex.ru/d/orTQpmbLngXa8A
- Contents: 18 photographs of Gurny, 960×1280.
- Coverage: frontal view, true left profile, true right profile, intermediate turns, and rear view.
- This is the canonical appearance reference set for the Gurny digital double. Do not ask the project owner to resend the link.
- Use the actual left/right profile photographs as profile references. Do not substitute three-quarter views for true profiles.

## Additional motion / multi-angle source

- Yandex Disk: https://disk.yandex.ru/d/M5zjAlBoND3PRA
- Archive: IMG_0073.rar, approximately 1.9 GB.
- Use as a supplementary motion and shape reference; it does not replace the 18-photo primary set above.

## Visual and product requirements

- Target: highly realistic likeness to the real person; no generic young-athlete footage or substitute avatar.
- Use the original approved voice recordings where voice is needed.
- Preserve the requested USSR lettering on applicable Olympic clothing/props.
- In the exercise UI, place the avatar in the left corner at approximately one quarter of the screen.
- Do not build an APK, merge this work into production, or publish a release until the avatar passes visual review.

## Verified implementation state (2026-11-06)

- Working branch: `feat/gurny-avatar-stage-integration`.
- The current 3-column WebP atlas defines `front`, `threequarter_left`, and `threequarter_right`.
- The current 468-vertex / 854-triangle head mesh is present.
- The avatar stage loads the unified atlas and hides the base skull mesh while its photo overlays are used.
- JavaScript syntax was statically checked in the preceding work session.
- The unified atlas still contains the front and two three-quarter projections. Separate true-profile overlays have now been added using the two profile-photo data URIs already embedded in `avatar-stage.js`; each is masked and UV-projected onto the reconstructed 3D head, and each has its own yaw visibility window.
- The profile overlay projection is a first implementation based on the head mesh's side-axis bounds. The two embedded profile photos have not been matched against the canonical 18-photo set; source identity, orientation, visual alignment, and seam quality remain **NOT PROVEN**.
- Browser/WebGL visual rendering and real-device appearance are **NOT PROVEN**. Preview deployment is READY, but protected browser preview has not been visually inspected.
- GitHub Actions run #42219031283 completed successfully on commit `837c863a13b506e623afa1c80d2f6d61852efd6b`: Node syntax checks and the multiview static smoke validator passed. This verifies code structure/payloads only; it does not prove likeness or rendered quality.

## Release gate

Before APK or production release:
1. Build separate calibrated `left_profile` and `right_profile` projections from the canonical 18-photo set.
2. Verify the actual image sources and UV/landmark correspondence; do not relabel a three-quarter projection as a profile.
3. Run the multiview smoke test in Node/CI.
4. Inspect front, both true profiles, both intermediate turns, and rear view in a browser/WebGL render.
5. Confirm no fallback athlete video is shown and confirm the USSR details and left-corner 1/4-screen placement.
6. Keep APK/build and production release blocked until visual review passes.


## Current acceptance snapshot (2026-11-07)

- CODE: `node --check` and the dedicated GitHub Actions multiview smoke workflow — **PASS** on `837c863a`.
- PREVIEW: Vercel deployment for `837c863a` — **READY**; protected browser rendering — **NOT PROVEN**.
- LIKENESS: **NOT ACCEPTED**. Current stage is a prototype: 468-vertex head mesh with photo projections, while body/clothing and some profile geometry remain procedural. Static smoke checks do not measure resemblance.
- PROFILE SOURCES: embedded left/right JPEGs are present, but matching them to the canonical 18-photo set is **NOT PROVEN**.
- RIGHTS: user confirmed agreement in chat; a separate signed document has not been independently reviewed in this repo.
- APK / physical Android / production: **NOT RUN**. Keep blocked until visual acceptance and explicit approval.
- PR #32 remains draft and unmerged. Branch is 9 commits behind `main`; do not synchronize blindly or force-push until conflicts and intervening changes are reviewed.
