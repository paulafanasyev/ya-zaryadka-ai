# Трёхпозиционный 2D-переключатель головы — v1.37

**Статус:** изолированный SVG review-кандидат; production-интеграция не выполнялась.

## Компоновка
- Один неизменный слой шеи, корпуса, воротника и плечевых полос.
- Три независимые головы: фронт фото №13, левый профиль фото №4, правый профиль фото №12.
- Все три вида используют один подбородочный якорь `(210,183)` и одну шейно-воротниковую композицию.
- Профили не зеркалятся. Переключение — 2D crossfade 180 ms, не 3D-поворот.
- При `prefers-reduced-motion: reduce` переходы отключены.

## Тестирование
- Структурный Python-тест: уникальные ID, все исходные фото, transforms, единый anchor и неизменная шея/воротник.
- Chromium browser test циклически переключает `left → right → front → right → left`, подтверждает ровно одну активную голову, неизменные якоря, видимую шею/воротник и отсутствие переходов в reduced-motion.
- Сходство 1:1, геометрия бокового корпуса, анимация движения шеи и Android/device остаются NOT PROVEN.
- Основной rig не изменён, PR не сливался, APK не собирался.
## CI evidence

- GitHub Actions [run 49055513357](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/49055513357) — **SUCCESS** on commit `38d62ce26b69488269a72a252e670b088bbeb0e8`.
- Chromium verified `left → right → front → right → left`; each settled state has exactly one fully visible head; the shared chin anchor remains `(210,183)`; neck and collar remain visible; reduced-motion transition duration is `0s`.