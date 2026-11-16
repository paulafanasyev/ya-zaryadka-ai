# Gurnov 2D — v0.8 (source pipeline)

Промежуточный пакет рисованного 2D-персонажа для «Зарядки чемпионов». Это cut-out rig из прозрачных спрайтов, не 3D-модель.

## Состав
- `generate_assets.py` — создание слоёв головы, шеи, корпуса, плеч/предплечий/кистей и бёдер/голеней/ступней.
- `render_cycles.py` — пять циклических GIF: спокойная поза ведущего, подъём рук, марш, приседание, боковой наклон.
- `preview.html` — страница просмотра GIF.
- `validation-report.json` — результаты тестов и известные ограничения.

## Запуск
Требуется Python 3.10+ и Pillow. Сохраните исходный turnaround-лист в файл и выполните:

```bash
python generate_assets.py --source /path/to/turnaround.png --out ./gurnov-assets
python render_cycles.py --assets ./gurnov-assets/assets --out ./gurnov-assets/previews
cp preview.html ./gurnov-assets/preview.html
```

Откройте `gurnov-assets/preview.html`: она ожидает каталог `previews/` рядом с HTML.

## Текущий статус
- В локальной сборке: 16 rig-слоёв и 17 PNG (включая исходный cutout).
- Пять GIF декодируются; число кадров: 48 / 64 / 48 / 64 / 60.
- Композит неподвижной позы отличается от исходного cutout на MAE 3.5989 по RGBA-пикселям.
- Тесты PNG-alpha, JSON и GIF: PASS.
- Циклы марша и бокового наклона требуют дополнительной полировки; остаточные края у суставов ещё присутствуют.
- Портретное сходство 1:1: **NOT PROVEN**.
- Браузерный runtime и Android-интеграция: **NOT PROVEN**.
- Бинарные PNG/GIF пока не синхронизированы с GitHub; в этой ветке сохранены воспроизводимые исходники и отчёт.
- Работа ведётся только в `feat/gurny-2d-puppet-animation`. APK не собирать, в `main` не вливать без отдельного разрешения.
