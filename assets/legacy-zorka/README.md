# Legacy «Пионерская зорька» exercise inventory

This folder is an **inventory/import scaffold**, not a bundle of media assets.

## What was imported
- `exercises.json`: exercise names and instructor/recording time ranges derived from the public annotation CSV.
- `source-manifest.json`: provenance and missing-asset/licensing status.

## What was not imported
- No MP3/audio file was present in the tracked files of the source repository.
- No exercise MP4/video file was present; the annotation contains references to filenames, not the files themselves.
- No pupil-fragment keypoint CSVs were copied.
- No original Python scripts were copied. The source repository does not identify a reuse licence in its repository metadata.

## Source
- Repository: https://github.com/webvic/i_workout_zorka
- Annotation: https://github.com/webvic/i_workout_zorka/blob/main/instructor_workout_source/df_keypoints_annotation.csv

The fact that a repository is public, or that a previous development team was dismissed, does not by itself establish rights to third-party code, music, recordings, video, or participant data. Before production use, record the relevant assignment/licence and participant-consent basis in this manifest.

## Validation status
- [x] Separate feature branch created.
- [x] Exercise metadata extracted from source annotation.
- [x] Media presence checked in source Git tree; no MP3/MP4/MOV/WebM/AVI/WAV/OGG/M4A files found.
- [ ] Original audio obtained and rights checked.
- [ ] Original exercise video obtained and rights checked.
- [ ] Dataset/code reuse rights verified.
- [ ] Integration tests and app wiring completed.
