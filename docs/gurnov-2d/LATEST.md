# Гурнов 2D — текущая версия

Текущая версия: **v1.7.0**. Разработка ведётся в ветке `feat/gurny-2d-puppet-animation`.

- v1.7.0: исправлены суставные pivots, добавлены векторные мостики кисти и манжеты, проверена связность силуэта в пяти позах.
- Полный пакет SVG runtime, builder, viewer, тестов и preview — архив `Gurnov_2D_v1.7.0_SVG_RIG.zip`.
- Runtime использует SVG path geometry; исходный рисунок используется только при сборке.

Проверки: SVG structure PASS; JS/mock-DOM PASS; builder PASS (393 path); pose silhouette connectivity PASS. Browser runtime, все промежуточные joint seams, likeness 1:1 и Android runtime — NOT PROVEN.

`main` не изменён. APK не собирался. PR/merge не выполнялись.
