# Gurnov avatar — Blender validation workstream

Base snapshot: `feat/gurny-avatar-stage-integration` at `ae115656c005d3e7f1d0c9ecffa3b6afc5fa71f0`.

## Goal
Create a reproducible Blender scene and visual review package for the selected Gurnov avatar candidate. This branch is for actual 3D scene validation, not a substitute still image.

## Reference sources
- Face and additional angles: https://disk.yandex.ru/d/orTQpmbLngXa8A
- Full-body 4K reference archive: https://disk.yandex.ru/d/M5zjAlBoND3PRA (IMG_0073.rar / IMG_0073.MOV)

## Required outputs
- A versioned .blend scene or deterministic Blender Python build script.
- Rendered front, left profile, right profile, 3/4 and full-body views.
- A comparison sheet with matching source frames and camera angles.
- Blender version, render settings, asset manifest and reproducible execution command.
- Explicit PASS / FAIL / NOT PROVEN results for geometry, textures, proportions and likeness.

## Acceptance gates
- Confirm Blender actually executed and produced the referenced renders.
- No generated still image may be represented as a 3D model or Blender render.
- Do not label likeness as accepted without direct multi-view comparison.

## Restrictions
- Do not merge to main, deploy production or build APK from this workstream.
