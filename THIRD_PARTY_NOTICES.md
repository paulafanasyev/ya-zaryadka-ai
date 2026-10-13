# Third-party notices and licensing boundaries

Copyright and permission statements in `LICENSE` apply only to original materials owned by Pavel Afanasev. They do not relicense, replace, or cancel the licenses of third-party code, fonts, images, datasets, model weights, voice recordings, SDKs, or native libraries.

## Required release checks

Before publishing or distributing a build, verify and retain:
- dependency and transitive-dependency license reports from the exact lockfile used for that build;
- upstream license and NOTICE files required by included packages;
- separate terms for downloadable or bundled AI models, voice models/recordings, and datasets;
- notices for fonts, icons, sample media, and other bundled assets;
- Android/iOS SDK and native-library notices, where applicable.

## Repository-specific notes

- **Я-Зарядка AI**: review the exact MediaPipe/runtime packages, bundled Piper/Pico voice assets, ONNX/runtime components, and any model files downloaded on first run. A package's software license does not automatically grant rights to a separately published model or voice.
- **Mobile Agent / OX**: review the pinned pnpm dependency graph and each native module, including the separately built sing-box/libbox component. The app's former package metadata declared MIT; the repository-level proprietary notice does not change the licenses of dependencies or permissions already granted for historical revisions.
- **AI English Teacher**: review the exact npm lockfile, WebLLM/model assets, teacher/avatar art, audio, video, and fonts. Model and media terms may differ from the code package license.

## Audit status

This document defines the boundary and release checklist; it is **not** a claim that every transitive dependency and every media/model asset has already been individually cleared. A release must not be marked license-audited until an SBOM/license report for its exact commit and asset inventory has been reviewed and retained.

## Historical reference audit (2026-10-10)

- `main` contains the current proprietary `LICENSE`.
- The following non-main branches were checked and had no `LICENSE`: `apk-build`, `app`, `chore/yazaryadka-ai-v2-training`, `ci/apk-only-artifact`, `feat/pico-offline-model-package`, `feature/supertonic3-litertlm-offline`, `fix/android-camera-permission`, `fix/android-embedded-piko-voice`, `fix/embed-offline-ai-five-voices`, `interactive-ai-charging-for-kids-8d0a9`, `pico-brain`, `piko-ai-voice`, `restore-v0.9.1`, `svetlana-ai-apk`, `vietnamese`, `y-zaryadka-ai-site-a9431`.
- A sample of historical tags (`apk-test-1`, `v0.3.0-build.2`, selected investor-demo/iOS-demo tags, and selected 1.1.0–1.1.2 tags) also had no `LICENSE`. This was a spot-check, not an exhaustive check of every tag.
- These refs were not rewritten. A new license on `main` does not amend old commits/tags or retroactively revoke permissions already granted under an earlier license.

## Specific asset-license finding: Russian Irina voice

The bundled `ru_RU-irina-medium.onnx` model and its config are published in the [Piper voices repository](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/irina/medium), whose repository-level metadata says MIT. However, the model's own [MODEL_CARD](https://huggingface.co/rhasspy/piper-voices/blob/main/ru/ru_RU/irina/medium/MODEL_CARD) explicitly lists the source dataset license as **Unknown**. The runtime package license does not resolve that dataset-rights uncertainty. Treat the voice model's rights for commercial redistribution as **NOT PROVEN** until the upstream dataset/voice rights are clarified.

## Bundled pose model: MediaPipe Pose Landmarker (2026-10-14)

`web-app/scripts/vendor-mediapipe.mjs` (runs on `npm install`) copies the `@mediapipe/tasks-vision` 0.10.14 runtime (`vision_bundle.mjs`, `wasm/`, Apache-2.0, upstream `LICENSE` kept next to it) into `web-app/vendor/mediapipe` and downloads `pose_landmarker_lite.task` from Google's `mediapipe-models` bucket. The Android APK and the Vercel site ship these files, so the app no longer has to reach jsDelivr or Google on first run. The runtime package license is Apache-2.0; the separately published model's terms (Google's MediaPipe model card) should be reviewed and retained with the release, per the checklist above.
