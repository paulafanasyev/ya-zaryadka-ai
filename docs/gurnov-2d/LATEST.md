# Gurnov 2D — latest working version

Current iteration: **v1.2.0** (source pipeline and contracts validated in GitHub Actions).

- [v1.2.0 README](v1.2.0/README_RU.md)
- [17-layer skeleton](v1.2.0/skeleton.json)
- [6 motion presets and 500 ms cross-fade](v1.2.0/motion-presets.json)
- [Recovered movement references](v1.2.0/motion-reference.json)
- [Face reference notes](v1.2.0/face-reference-notes.md)
- [Photo-to-2D head pipeline](v1.2.0/apply_face_reference.py)
- [Validation report](v1.2.0/validation-report.json)
- [GitHub Actions: v1.2.0 validation PASS](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/44043809434)

Source photos 1000076531.jpg (front) and 1000076563.jpg (profile) were recovered from Library; they are not copied to GitHub.
Transparent PNG layers and rendered GIF cycles are still local build outputs, not committed binaries.
Face likeness 1:1: NOT PROVEN. Photo pipeline tests use synthetic fixtures; the actual source photo has not yet been processed into the final head layer and visually accepted.
Browser runtime and Android integration: NOT PROVEN.
APK built: no. main changed: no. PR merged: no.

Development branch: feat/gurny-2d-puppet-animation.
