# Подготовка к генерации видео зарядки Гурного / Пико

Этот пакет содержит всё, что нужно для генерации роликов по упражнениям.
Когда лимит генерации изображений/видео снимется — можно сразу начинать.

## Структура

- `prompts/` — готовые промпты для каждого упражнения
- `poses/` — точное описание ключевых поз (для контроля consistency)
- `timing/` — рекомендуемый тайминг 40-секундных роликов
- `voice/` — фразы, которые должен говорить Пико

## Порядок упражнений (как в репозитории)

1. neck — Наклоны головы в стороны
2. twist — Повороты корпуса с руками перед грудью
3. trunk — Наклоны корпуса
4. squat — Приседания
5. toes — Наклоны к полу

## Общий стиль персонажа (использовать в каждом промпте)

```
Soft friendly cartoon style, elderly kind Russian coach named Pico, 
soft gray hair, short neat gray beard, warm kind blue eyes, gentle smile, 
bright blue tracksuit with white stripes on sleeves and legs, 
small Soviet sports emblem (red and gold) on the left chest, 
full body visible, soft warm lighting, rounded friendly features, 
child-friendly, clean light background, high quality 2D animation style
```
