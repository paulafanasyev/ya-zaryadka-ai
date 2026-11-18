# Гурнов 2D — текущая разработка

Текущая версия рига: **v1.6.0**. Разработка ведётся в ветке `feat/gurny-2d-puppet-animation`.

- [README v1.6.0](v1.6.0/README_RU.md)
- [SVG-риг runtime](v1.6.0/puppet.js)
- [Анатомический SVG builder](v1.6.0/build_vector_puppet.py)
- [Ручная SVG-отрисовка головы](v1.6.0/refine_head.py)
- [Иерархия суставов и pivots](v1.6.0/rig-config.json)
- [Позы и комплекс упражнений](v1.6.0/motion-presets.json)
- [Тесты runtime на mock DOM](v1.6.0/test_puppet_runtime.js)
- [SVG rig validator](v1.6.0/validate_rig.py)
- [Интерактивный локальный просмотрщик](v1.6.0/index.html)

## Проверки

- SVG source: 17 групп, 391 path, без embedded raster/video — **PASS**.
- JS syntax — **PASS**.
- Hierarchical transform / seven pose presets / sequence cancellation on mock DOM — **PASS**.
- Static pose previews — **PASS**.
- Browser runtime — **NOT PROVEN** (Chromium access to the local preview was blocked by the environment).
- Joint seams in all extreme poses — **NOT PROVEN**.
- 1:1 face likeness — **NOT PROVEN**; hand-authored SVG head is a first stylized pass requiring review.
- Android integration and performance — **NOT PROVEN**.

The source drawing is needed only at build time under `reference/Gurnov_2D_character_front.png`; private photo references are not committed. Generated SVG output and preview images are local build artifacts; the reproducible builder and runtime source are committed.

**No APK built. `main` untouched. No PR merge.**
