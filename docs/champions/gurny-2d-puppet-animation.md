# Gurny 2D Puppet Animation — Implementation Lock

Status: IN PROGRESS  
Working branch: `feat/gurny-2d-puppet-animation`  
Base: `feat/gurny-avatar-stage-integration`

## Product decision (owner-confirmed 2026-11-13)

The Champion coach is a drawn, full-body **2D animated character** of Vladimir Borisovich Gurny.

This replaces the prior 3D reconstruction direction. Do not use a Three.js head/body mesh, projected photo textures, a live video player, or raw source footage as the on-screen avatar. Source videos are motion and likeness references only. Do not present a video clip as the completed 2D puppet.

## Existing source material — reuse, do not request resubmission

Canonical appearance reference:
- https://disk.yandex.ru/d/orTQpmbLngXa8A
- 18 portrait photographs, 960×1280, including frontal, true left/right profiles, intermediate turns and rear view.
- Use true left/right profile photographs for profile drawing; do not substitute 3/4 views.

Supplementary body/motion reference:
- https://disk.yandex.ru/d/M5zjAlBoND3PRA
- `IMG_0073.rar`, approximately 1.9 GB.

Exercise archive:
- https://disk.yandex.ru/d/aMRqnRdfC2boVA
- Folder «Зарядка Гурного 2.0»; 15 source videos, 34 images, 3 audio files and 4 documents/presentations are recorded in the existing project inventory.

Previously reviewed exercise clips and provisional movement labels:
- `20250213_211815.mp4` and `Видео WhatsApp 2025-03-24 в 20.31.10_47862fea.mp4` — neck/head side tilts.
- `20250213_211847.mp4` and `Видео WhatsApp 2025-03-24 в 20.31.57_330d7a97.mp4` — torso twists with arms forward.
- `20250213_211932.mp4` and `20250213_212246.mp4` — trunk bends / return upright.
- `20250213_212723.mp4` and `Видео WhatsApp 2025-03-24 в 20.33.30_85b44e44.mp4` — squat cycle.
- `Видео WhatsApp 2025-03-24 в 20.33.07_4ad5144b.mp4` — forward bend toward the floor.

Other catalogued videos remain available for review; do not invent movement labels for unmapped footage.

## 2D character construction

Create a coherent drawn character, not a set of unrelated still photos:
1. Establish a likeness-approved master drawing from the canonical 18-photo set: face shape, age lines, eyes, nose, mouth, hairline, ears, beard/facial hair if present, neck and body proportions.
2. Create full-body front, left profile, right profile and 3/4 views. Keep clothing and approved USSR lettering faithful to the references.
3. Split artwork into animation-ready layers: head, neck, torso, upper/lower arms, hands, pelvis, upper/lower legs and feet. Keep joints concealed with overlap.
4. Rig as a 2D puppet with smooth pivots, deformation and easing. Avoid visible seams, floating joints, rubber limbs and pasted-on photo textures.
5. Prepare loops: neutral standing/idle (breathing, blink, subtle head movement), head tilt, torso twist, trunk bend, squat, forward bend, plus transitions in/out of each exercise.
6. The coach remains visible during the whole routine. Exercise UI placement: left corner, approximately 25% of the available screen width, as previously requested.
7. Preserve source voice recordings where audio is used; do not synthesize or clone a voice. Audio must remain separate from the drawn animation timeline.

## Acceptance gates

- LIKENESS: human visual review against canonical photos; no generic elderly-athlete substitute.
- DRAWING: full-body front and both true profiles are coherent and recognizably the same person.
- RIG: joints, hands, feet, face and clothing remain stable throughout loops.
- MOTION: each cycle matches the corresponding source clip; neutral idle fills all gaps and transitions.
- UI: avatar stays present throughout training in the left-corner 1/4-screen placement.
- RUNTIME: browser preview inspected at mobile and desktop sizes; report separately from static/code tests.

## Hard release constraints

- Do not build an APK.
- Do not merge into main or production.
- Do not publish a production release.
- Do not claim likeness, animation quality, browser rendering or device operation is PASS without the corresponding visual/runtime evidence.
- Keep all work isolated on this branch until owner visual approval.
