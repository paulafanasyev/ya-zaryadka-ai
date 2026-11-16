# Гурнов 2D — v1.1.0 (рабочий cut-out риг)

Рисованный 2D-персонаж для «Зарядки чемпионов». Это набор независимых спрайтов и суставная анимация, не 3D-модель.

## Изменения v1.1.0
- Уточнены плечевые маски и pivots; руки поднимаются наружу от головы, не пересекая лицо.
- Марш выполняется поворотом бедра и сгибом колена; удалён сдвиг всей ноги вверх, который создавал разрыв у таза.
- Сцена 500×1100 px с боковым offset 65 px, чтобы кисти не обрезались при подъёме рук.
- Underpainting корпуса восстановлен локальным OpenCV inpainting вместо полосчатой интерполяции.
- Добавлен экспериментальный слой головы, стилизованный по фронтальной фотографии Гурнова. Исходное фото не включено в пакет и не загружается в GitHub.
- Сохранён исходный рисованный слой головы как fallback: head_drawn_backup.png.
- Пять циклов: ведущий, подъём рук, марш, приседание и наклон. 48 кадров, 2 секунды, средняя частота 24 fps.

## Сборка
Требуется Python 3.10+, Pillow, NumPy и OpenCV:

    python -m pip install -r requirements.txt
    python build_rig.py --source reference_sheet_input.png --out ./build
    python apply_face_reference.py --photo /path/to/gurnov-front-photo.jpg --assets ./build/assets --preview ./build/previews/face_reference_preview.jpg
    python render_previews.py --assets ./build/assets --out ./build/previews
    python validate_package.py --root ./build

apply_face_reference.py использует локальное фото только для построения stylized head layer. Фото не включается в пакет.

## QA
- 17 элементов в rig.json; 20 PNG RGBA в варианте с фото-происхождением головы (включая резервную рисованную голову).
- Пять GIF 500×1100, 48 кадров, 2 секунды каждый; задержки кадров 40/50 мс, средняя частота 24 fps.
- Проверки PNG, GIF, JSON и Python: PASS. Метрики стыка первого/последнего кадра находятся в validation-report.json.
- Плечевые швы, края маски головы и переход к воротнику ещё требуют ручной художественной полировки.
- Сходство лица 1:1: NOT PROVEN. Фото-derived слой экспериментальный, не утверждён владельцем проекта.
- Браузерный runtime и Android-интеграция: NOT PROVEN.
- APK не собирался; main не менялся.

Рабочая ветка: feat/gurny-2d-puppet-animation. Не сливать в main до отдельной приёмки лица и интеграции.
