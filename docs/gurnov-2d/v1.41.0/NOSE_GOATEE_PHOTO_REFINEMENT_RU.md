# Gurnov 2D v1.41.0 — уточнение носа, волос и бороды по фото

Дата: 2026-12-02  
Рабочая ветка: `feat/gurny-2d-puppet-animation`

## SVG-геометрия

- `data-face-revision` обновлён до `1.18.0`; файл остаётся автономным векторным SVG, без `<image>`, `<video>`, `<foreignObject>` и внешних image URL.
- Нос: горизонтальный масштаб уменьшен до `0.96`, перенос контура сделан более вертикальным, изменены крыло и кончик носа. Контрольные path-тесты закреплены в head validation.
- Борода: отдельный белый goatee получил более округлённый нижний контур; масштаб уменьшен до `1.45 × 1.05` и продолжает выполняться вокруг опорной точки `(386,187)`, чтобы деталь не отрывалась от подбородка.
- Волосы: боковая прядь смягчена, убран чрезмерно острый выступ у виска.
- Количество геометрии сохранено: 41 `path`, 45 SVG shape elements и 10 адресуемых слоёв головы. Production full-body rig остаётся 17-слойным с 393 path-контурами.
- Синхронизированы `gurny-2d-stage.js`, тесты face/head/stage, app smoke и PWA cache `yz-v34`.

## Дополнительная проверка Library

- Повторно использованы уже имеющиеся фото фронта, 3/4 и профиля, исходный pose sheet, turnaround, prototype ZIP v0.1 и MP4/GIF warm-up cycle.
- Дополнительно распакован архивный `Gurnov_2D_rig_prototype_v0.3.zip`: 32 path и ранняя схема отдельных частей тела. Он оставлен референсом, а не production-заменой: его лицо заметно упрощённее текущей куклы.

## Причины промежуточных падений

- После обновления face revision тест stage adapter продолжал требовать `v1.17.0` и `avatarFaceRevision = '1.17.0'`. Это был устаревший тестовый контракт, а не ошибка SVG-геометрии.
- Оба ожидания обновлены до `v1.18.0`. Структурная/векторная validation до этого уже проходила; контрольный puppet run #147 прошёл полностью.

## VERIFIED

- Puppet smoke **#147**: `vector-puppet-smoke` — 14/14 PASS; `v1-24-vector-validation` — 11/11 PASS. [GitHub Actions #147](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46841426317)
- App integration **#105** — 9/9 PASS. [GitHub Actions #105](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46841426406)
- Legacy validation **#80** на текущем наборе кода — SUCCESS. [GitHub Actions #80](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46840994683)
- В предыдущем этапе #136/#96/#77 также прошли puppet, integration и legacy проверки.

## NOT PROVEN / BLOCKED

- Сходство лица 1:1 не доказано. SVG стал ближе к референсам по носу и форме бороды, но окончательная художественная приёмка остаётся открытой.
- Полные пропорции тела и визуальная деформация суставов на реальном Android-устройстве ещё не приняты.
- Процедурный `startSpeaking/stopSpeaking` есть и покрыт тестами, однако синхронизация рта с отдельным мужским TTS Гурнова ещё не подключена.
- GitHub runner создаёт PNG preview, но `actions/upload-artifact` возвращает `Failed to CreateArtifact: Artifact storage quota has been hit`; upload оставлен неблокирующим. API run #147 вернул пустой список артефактов. Поэтому PNG v1.18 из Actions не доступен.
- Сохранённый `IMG_0073.rar` (2,044,170,991 байт) и ZIP от 05.11.2026 (2,374,300 байт) найдены, но содержимое пока не извлечено.

## Ограничения публикации

`main` не изменялся. PR не сливался. APK не собирался.