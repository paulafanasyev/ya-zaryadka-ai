# Локальный аудит 2D-материалов — 19.11.2026

## VERIFIED

- `1000076531.jpg` (фронт) и `1000076563.jpg` (профиль): оба 1152×1536.
- `Gurnov_2D_prototype_v0.1.zip`: фронт, pose sheet и GIF/MP4; архив извлечён.
- `Gurnov_2D_character_turnaround.png` просмотрен.
- `Gurnov_2D_clean_pose_cycle_v0.5.zip`: 6 прозрачных полнофигурных PNG.
- `Gurnov_2D_arm_warmup_demo.gif`: 8 кадров, 384×512.
- `gurnov_2d_pose_cycle.gif`: 6 кадров, 512×512.
- `Анимация: подъём рук пожилого спортсмена.gif`: 6 кадров, 504×506.
- `1000077198.mp4`: 544×704, 25 fps, 5.44 s.
- `Gurnov_2D_arm_warmup_demo.mp4`: 768×1024, 25 fps, 4.88 s.
- SVG v0.3: XML PASS, 21 unique IDs, vector-only. Архивный README ошибочно пишет 20 IDs.
- Clean cycle v0.5: 6 transparent full-body PNG — PASS.
- Inline preview JS (копия из branch HTML): `node --check` PASS.
- Изолированные video/3D guard regex и arm-cycle contract: PASS.

## NOT PROVEN

- Репозиторный smoke script не запущен: GitHub Actions run #16 и retry завершились за несколько секунд с пустыми steps, без runner name и без доступных логов.
- Текущий head SVG v1.10.0 не удалось визуально сравнить с фотографиями: preview artifact CI не создан.
- 1:1 сходство лица/тела и runtime на браузере/Android не подтверждены.
- Полный `IMG_0073.rar` и второй Yandex Disk архив недоступны в Library; web retrieval не открывает их ссылки. Два фото из Library использованы, повторная загрузка не требуется.

## Face reference

У исходника: узкое вытянутое лицо, короткие серебристые волосы зачёсаны назад/в сторону, тонкие усы, компактная бородка на подбородке, чистые щёки, нейтральный рот. v0.1 рисунок заметно шире в щеках/челюсти, с полной бородой и более широкой улыбкой; это не целевая форма.

Локальные контакт-листы:
- `gurnov_face_reference_audit.png`
- `clean_cycle_v05_contact.png`
- `1000077198_video_contact.png`
- `Gurnov_2D_arm_warmup_demo_video_contact.png`
