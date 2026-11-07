# Gurnov avatar — geometry reconstruction workstream

Base snapshot: `feat/gurny-avatar-stage-integration` at `ae115656c005d3e7f1d0c9ecffa3b6afc5fa71f0`.

## Goal
Replace the current low-resolution reconstructed head/projection approach and procedural body with continuous, anatomically coherent 3D geometry based on the canonical multi-view references.

## Reference sources
- Face and additional angles: https://disk.yandex.ru/d/orTQpmbLngXa8A
- Full-body 4K reference archive: https://disk.yandex.ru/d/M5zjAlBoND3PRA (IMG_0073.rar / IMG_0073.MOV)

## Work scope
- Reconstruct skull, jaw, ears, nose, neck and head silhouette as continuous geometry.
- Rebuild torso, limbs, hands and feet proportions from full-body views.
- Preserve front, left profile, right profile, 3/4 and rear silhouette consistency.
- Do not use flat photo planes as a substitute for 3D volume.

## Acceptance gates
- No visible cracks, disconnected surfaces or profile silhouette jumps.
- Front and both profiles preserve the same identity and proportions.
- Neutral pose and exercise poses do not deform anatomy unnaturally.
- Supply reproducible renders and record the exact source frames used.

## Restrictions
- Do not merge to main, deploy production or build APK from this workstream.
- Do not claim one-to-one likeness until visual comparison against the source views is documented.
