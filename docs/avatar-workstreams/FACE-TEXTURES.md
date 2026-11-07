# Gurnov avatar — face and texture calibration workstream

Base snapshot: `feat/gurny-avatar-stage-integration` at `ae115656c005d3e7f1d0c9ecffa3b6afc5fa71f0`.

## Goal
Build a consistent facial material/UV pipeline from the canonical face archive and multi-view body recording, without stretching one frontal photograph across the head.

## Reference sources
- Face and additional angles: https://disk.yandex.ru/d/orTQpmbLngXa8A
- Full-body 4K reference archive: https://disk.yandex.ru/d/M5zjAlBoND3PRA (IMG_0073.rar / IMG_0073.MOV)

## Work scope
- Verify the identity and orientation of every front, 3/4 and profile source frame.
- Create separate, correctly registered facial regions and texture maps for skin, hair, beard and eyebrows.
- Calibrate UV seams, color balance, scale and perspective across views.
- Reject any embedded profile image whose source identity cannot be verified.

## Acceptance gates
- No stretched facial features, visible photo-plane edges, halo, glow or mismatched beard/hair boundaries.
- Texture remains registered while rotating through front, both profiles and 3/4 views.
- Keep source-frame provenance for every texture.

## Restrictions
- Geometry changes belong in the geometry branch; do not silently mix them here.
- Do not merge to main, deploy production or build APK from this workstream.
