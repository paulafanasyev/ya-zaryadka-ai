# «Зарядка чемпионов»: Владимир Борисович Гурный

## Public profile

Use the full name **Владимир Борисович Гурный** (not «Виталий Гурнов»).

The new catalog entry lives in `web-app/assets/champions/champions.js`. It is loaded by `web-app/index.html`, rendered from `web-app/app.js`, and included in the service-worker shell cache.

## Biography sources

A Soviet sports-coaching list dates his birth to **11 November 1941**.

- [Российский государственный архив кинофотодокументов](https://photo.rgakfd.ru/person/770116): born 1941; parachutist; Honored Master of Sports; multiple champion and record-holder of the USSR and world.
- [«Чемпионат» biography](https://www.championat.com/authors/4949/1.html): Honored Master of Sports of the USSR, Honored Coach of the USSR in parachuting, 42-time USSR record-holder, 8,152 parachute jumps, including more than 500 test and 50 experimental jumps.
- [List of Honored Coaches of the USSR for 1979](https://sport-strana.ru/zasluzhennyj-trener-sssr-1979/): Vladimir Gurny listed for parachuting.
- [Interview with Alexander Beloglazov](https://www.sc.zharikov.design/article/Interview-beloglazov.html): describes Gurny leading the USSR group-acrobatics team formed in 1982; the eight-person team placed fourth at the 1985 World Championships in Yugoslavia and received a best-debut award.
- [Project meeting on RUTUBE](https://rutube.ru/video/e1fca7b7cb83b37ff53304e616176278/): project partner describes him as world champion and head coach of the USSR parachuting team and confirms a meeting around Ya-Zaryadka.

## Achievements from Vladimir Borisovich's own account

The project team identifies a video in the archive below in which Gurny speaks about his career. The following figures are included in the public profile as **his own account**, not represented as independently checked championship-by-championship records:

- six-time world champion;
- participated in setting 36 world records;
- prepared more than 30 world champions;
- served as senior coach of the USSR for eight years;
- more than 60 years of sports and coaching work.

These are kept separate from the published «Чемпионат» biography's figure of 42 USSR records. The two statements describe different categories and are not silently combined. The exact video filename and timecode still need to be indexed for a precise clip citation.



## Source video archive

Public archive: https://disk.yandex.ru/d/aMRqnRdfC2boVA  
Folder title: **«Зарядка Гурного 2.0»**  
The public Yandex Disk API reports 56 objects: 15 video files, 34 images, 3 audio files, and 4 documents/presentations. The browser listing initially exposed only part of the archive, so the API inventory is authoritative for cataloguing. The app exposes all 15 video files:

1. `20250213_211815.mp4`
2. `20250213_211847.mp4`
3. `20250213_211932.mp4`
4. `20250213_212246.mp4`
5. `20250213_212723.mp4`
6. `2_5276136515888507513 (1).mp4`
7. `IMG_0202.MP4`
8. `IMG_9844.MOV`
9. `f12220.mp4`
10. `f12222.mp4`
11. `Видео WhatsApp 2025-03-24 в 20.31.10_47862fea.mp4`
12. `Видео WhatsApp 2025-03-24 в 20.31.57_330d7a97.mp4`
13. `Видео WhatsApp 2025-03-24 в 20.32.34_b51e7f2e.mp4`
14. `Видео WhatsApp 2025-03-24 в 20.33.07_4ad5144b.mp4`
15. `Видео WhatsApp 2025-03-24 в 20.33.30_85b44e44.mp4`

The app preserves all source videos in the inventory and offers **nine short clips with a preliminary visual movement mapping and a matching pose detector**. The mappings are intentionally limited to clips that could be reviewed as individual movement examples; longer mixed routines and historical footage are not selectable as if they represented one exercise.

Preliminary mappings currently in the web branch:
- `20250213_211815.mp4` and `Видео WhatsApp 2025-03-24 в 20.31.10_47862fea.mp4` — head tilts to the side (`neck`);
- `20250213_211847.mp4` and `Видео WhatsApp 2025-03-24 в 20.31.57_330d7a97.mp4` — torso twists with arms held in front (`twist`);
- `20250213_211932.mp4` and `20250213_212246.mp4` — trunk bends / return to upright (`trunk`);
- `20250213_212723.mp4` and `Видео WhatsApp 2025-03-24 в 20.33.30_85b44e44.mp4` — squat cycle (`squat`);
- `Видео WhatsApp 2025-03-24 в 20.33.07_4ad5144b.mp4` — forward bend toward the floor (`toes`).

The web UI uses these mappings to select the counter automatically; children no longer choose a detector manually for these clips. Three movement detectors were added for head tilt, torso twist and trunk bends. The detector smoke test uses synthetic landmark sequences and proves a full test cycle produces a count. This is **not yet proof of real-camera accuracy**; phone/browser testing and comparison against the source videos are still required.

The remaining video records stay in the archive inventory only:
- `f12220.mp4` and `f12222.mp4` are archival parachuting-sport footage, not exercise demonstrations;
- `2_5276136515888507513 (1).mp4` and `IMG_9844.MOV` are long mixed recordings that need timecode-level exercise segmentation;
- `IMG_0202.MP4` needs framing/content review before assigning a countable movement;
- the download request for `Видео WhatsApp 2025-03-24 в 20.32.34_b51e7f2e.mp4` intermittently returned HTTP 500, so it remains unmapped.

## Required work before activating as countable exercises

For every source clip, record:

- verified movement name, source filename, start/end timecodes and order;
- setup, starting/ending positions, movement phases, pace and safe range of motion;
- whether the motion maps to an existing `YZDetector` exercise type or requires a new detector;
- coach cues for Pico and age-appropriate scaled repetitions/duration;
- manual and automated validation of the counter against representative footage.

Only after this review should exercises be added as countable training items. A profile/catalog entry alone does not prove pose-recognition or correct repetition counting. Keep separate evidence for source/video review, code/CI, packaged APK and a physical-device runtime test.

## Future champions

Add future athletes as additional records in the `champions` array. Each entry should include a stable id, verified bio/achievements with source URLs, a source video folder, and an explicit video-review status. Avoid implying endorsement or permission to use a person's name, likeness or video unless the project has the necessary authorization.
