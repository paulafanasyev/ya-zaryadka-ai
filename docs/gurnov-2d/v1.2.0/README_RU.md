# Гурнов 2D — v1.2.0

Новый этап рабочей рисованной 2D-куклы для «Зарядки чемпионов». Используется cut-out риг из независимых PNG-слоёв и 2D Canvas runtime из v0.7. 3D-модель и проигрывание исходного видео вместо куклы не используются.

## Что найдено и повторно используется
- Gurnov_2D_prototype_v0.1.zip — исходный пакет с фронтальным рисунком, листом поз и GIF/MP4 разминки.
- Gurnov_2D_character_front.png — исходная база полного роста.
- Gurnov_2D_character_pose_sheet.png и Gurnov_2D_character_turnaround.png — ориентиры поз и одежды.
- Gurnov_2D_arm_warmup_demo.mp4 — ранее созданный цикл подъёма рук.
- 1000077198.mp4 — пользовательское видео-референс движения; используется только для последовательности ключевых поз.
- 1000076531.jpg — фронтальное фото Гурнова, 1152×1536.
- 1000076563.jpg — профильное фото Гурнова, 1152×1536.

Исходные фотографии остаются в Library и не включаются в репозиторий.

## Изменения v1.2.0
- Добавлена нормализация исходного фронтального рисунка в точный холст 370×940.
- Подготовлен новый фото-ориентированный pipeline головы: EXIF, проверка crop box, stylized 2D filter, прозрачная маска, сохранение резервной рисованной головы.
- Сформированы 17 слоёв скелета: корпус, шея, голова, плечи, предплечья, кисти, бёдра, голени и ступни, плюс underlay/static detail.
- Добавлены шесть режимов: ведущий, спокойная поза, подъём рук, марш, приседание, боковой наклон.
- Переходы между режимами используют smoothstep cross-fade 500 мс.
- Добавлены тесты Python и Node для структуры рига, crop/mask pipeline и циклов.

## Локальная сборка
Python 3.10+, Pillow, NumPy, OpenCV; Node 22+ для runtime tests.

    python -m pip install -r requirements.txt
    python prepare_reference_sheet.py --front /path/Gurnov_2D_character_front.png --out ./reference_sheet_input.png
    python ../v1.1.0/build_rig.py --source ./reference_sheet_input.png --out ./build
    python apply_face_reference.py --photo /path/1000076531.jpg --assets ./build/assets --preview ./build/previews/face_reference_preview.jpg
    cp skeleton.json ./build/assets/skeleton.json
    cp motion-presets.json ./build/assets/motion-presets.json
    python ../v1.1.0/render_previews.py --assets ./build/assets --out ./build/previews
    python -m unittest discover -s . -p 'test_*.py'
    node --test puppet-runtime.test.mjs

Откройте preview.html через локальный HTTP-сервер из каталога v1.2.0. Папка build/assets должна лежать рядом с preview.html как assets/.

## Ограничения и критерии приёмки
- Фото-ориентированный слой головы не равен автоматическому подтверждению сходства 1:1.
- Маски суставов построены по существующему рисунку; при экстремальных углах возможны швы.
- Точные траектории исходного движения ещё не сняты покадрово; текущие keyframes — авторские, ориентированные на найденные видео.
- Browser runtime и Android runtime требуют отдельной визуальной проверки.
- APK не собирался, main не менялся, PR не сливался.
