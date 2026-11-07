# -*- coding: utf-8 -*-
"""Генерация ассетов цифрового аватара Владимира Гурного из референсных фото.

Источник фото: архив владельца проекта (Яндекс.Диск). Скрипт не входит в
рантайм: он один раз готовит финальные ассеты. Запуск:
  python scripts/gurny-avatar.py <папка с фото> <выходная папка>

Лицо берётся с нейтрального фронтального кадра 49-13. Декаль покрывает всю
голову (волосы, уши, борода) по силуэту: на 3D-модели не остаётся светлой
полосы кожи черепа между краем фото и 3D-волосами. Плечи/грудь/эмблема — из
того же кадра, палитра — медианы по маскам кожи и куртки.
"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import json, os, sys

src_dir = sys.argv[1] if len(sys.argv) > 1 else '.'
out_dir = sys.argv[2] if len(sys.argv) > 2 else '.'
os.makedirs(out_dir, exist_ok=True)

FRONT = os.path.join(src_dir, 'PHOTO-2026-11-04-10-09-49-13.jpg')   # нейтраль, фронт
front = Image.open(FRONT).convert('RGB')


def median_color(im, box):
    region = im.crop(box).resize((24, 24))
    data = list(region.getdata())
    n = len(data)
    return tuple(sorted(p[i] for p in data)[n // 2] for i in range(3))


def hexc(rgb):
    return '#%02x%02x%02x' % rgb


# ── Фото-декаль головы ─────────────────────────────────────────────────────
# Кроп всей головы: волосы сверху, уши по бокам, борода снизу. Пропорции
# 320×450 (0.711) проверяются тестом web-app/tests/gurny-avatar.test.cjs.
HEAD_BOX = (325, 230, 645, 680)          # 320 × 450
head = front.crop(HEAD_BOX)
W, H = head.size

# Силуэт головы (точки в координатах кропа, обведены по фото 49-13).
SIL = [
    (160, 27), (143, 30), (130, 35), (115, 45), (91, 58), (75, 74),
    (61, 94), (47, 116), (36, 140), (28, 165), (23, 190), (19, 218),
    (18, 246), (20, 274), (26, 302), (32, 328), (42, 352), (54, 375),
    (73, 394), (90, 409), (109, 420), (129, 429), (150, 434), (168, 437),
    (187, 430), (203, 423), (224, 412), (246, 396), (256, 376), (266, 353),
    (276, 330), (287, 308), (295, 286), (299, 262), (300, 234), (300, 206),
    (296, 178), (290, 152), (282, 128), (271, 108), (257, 92), (241, 78),
    (224, 64), (208, 52), (192, 42), (176, 33),
]
mask = Image.new('L', (W, H), 0)
ImageDraw.Draw(mask).polygon(SIL, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(radius=8))
edge = Image.new('L', (W, H), 0)
ImageDraw.Draw(edge).rectangle((1, 1, W - 2, H - 2), fill=255)
edge = edge.filter(ImageFilter.GaussianBlur(radius=4))
mask = ImageChops.multiply(mask, edge)
# Сжимаем полупрозрачную полосу: широкий мягкий край давал светлый ореол
# поверх волос. Оставляем плавный, но узкий переход.
mask = mask.point(lambda v: max(0, min(255, (v - 26) * 255 // 175)))

# Фон, попавший в силуэт (тёмно-синий воротник куртки у шеи/челюсти, стена и
# дерево сверху): вырезаем по HSV, а не только по превышению синего канала —
# тёмно-синяя куртка в тени иначе остаётся «клином» у подбородка.
rgb = head.load()
mp = mask.load()
for yy in range(H):
    for xx in range(W):
        r, g, b = rgb[xx, yy]
        mx = max(r, g, b)
        mn = min(r, g, b)
        df = mx - mn
        s = (df / mx) if mx > 0 else 0
        if df == 0:
            h = 0
        elif mx == r:
            h = (60 * ((g - b) / df)) % 360
        elif mx == g:
            h = 60 * ((b - r) / df + 2)
        else:
            h = 60 * ((r - g) / df + 4)
        blue = (180 <= h <= 270 and s > 0.10 and mx > 18) or (b > r + 18 and b > g + 8)
        # Светлая окантовка воротника/рубашки у правой челюсти: в нижне-правой
        # зоне маски убираем малонасыщенное светлое (белый кант, клетка рубашки).
        # Остатки тёмно-синей куртки в тени у бороды: синий доминирует над
        # зелёным, а седые пряди бороды нейтрально-серые и не страдают.
        darkBlue = (yy > H * 0.62) and (b > g + 6) and (mx < 130)
        if blue or darkBlue:
            mp[xx, yy] = 0

# Ниже линии челюсти декаль обрезается: фото-воротник и клетчатую рубашку
# заменяют 3D-шея и стойка воротника из avatar-stage.js. Кривая проходит ниже
# бороды (подбородок не страдает) и отсекает светлую окантовку у правой челюсти.
JAW = [(0, 395), (40, 412), (80, 430), (120, 445), (160, 452),
       (195, 447), (210, 438), (222, 418), (235, 400), (252, 388),
       (275, 380), (320, 372)]
cutter = Image.new('L', (W, H), 255)
ImageDraw.Draw(cutter).polygon([(0, H)] + JAW + [(W, H)], fill=0)
cutter = cutter.filter(ImageFilter.GaussianBlur(radius=9))
mask = ImageChops.multiply(mask, cutter)

# Правая челюсть зеркалится с чистой левой: на фото именно там воротник куртки
# и белый кант, которые дают светлую полосу поверх 3D-воротника. Зеркало по оси
# лица (x≈160) с мягким переходом 10 px — борода/кант остаются симметричными.
import numpy as np
head_np = np.asarray(head, dtype=np.float32).copy()
mask_np = np.asarray(mask, dtype=np.float32).copy()
ZX0, ZY0, ZX1, ZY1 = 210, 336, 248, 450
src_w = ZX1 - ZX0
src = head_np[ZY0:ZY1, 320 - ZX1:320 - ZX0][:, ::-1, :]
src_m = mask_np[ZY0:ZY1, 320 - ZX1:320 - ZX0][:, ::-1]
fy = np.clip((np.arange(ZY0, ZY1, dtype=np.float32) - ZY0) / 14.0, 0, 1)[:, None]
fx = np.clip((np.arange(ZX0, ZX1, dtype=np.float32) - ZX0) / 14.0, 0, 1)[None, :]
fz = (fy * fx)[..., None]
head_np[ZY0:ZY1, ZX0:ZX1] = head_np[ZY0:ZY1, ZX0:ZX1] * (1 - fz) + src * fz
mask_np[ZY0:ZY1, ZX0:ZX1] = mask_np[ZY0:ZY1, ZX0:ZX1] * (1 - fz[..., 0]) + src_m * fz[..., 0]
head = Image.fromarray(np.clip(head_np, 0, 255).astype(np.uint8))
mask = Image.fromarray(np.clip(mask_np, 0, 255).astype(np.uint8))

# У правой челюсти маска делается жёсткой: полупрозрачный край декали там ложится
# на фон (3D-шея уже), и любой feather читается светлой полосой. Жёсткая альфа
# даёт чистый силуэт бороды/воротника без полосы.
m_np = np.asarray(mask, dtype=np.float32).copy()
hard_zone = (np.arange(W, dtype=np.float32)[None, :] > W * 0.55) & (np.arange(H, dtype=np.float32)[:, None] > H * 0.68)
m_np[hard_zone] = np.where(m_np[hard_zone] > 120, 255.0, 0.0)
mask = Image.fromarray(np.clip(m_np, 0, 255).astype(np.uint8))

# Белый кант куртки у правой челюсти: почти белые пиксели, соседние с синим
# (кант/клетка), перекрашиваем в цвет куртки — иначе поверх 3D-воротника
# остаётся светлая полоса. Борода не нейтрально-белая (≤238), её не задеваем.
import numpy as np
arr = np.asarray(head, dtype=np.float32).copy()
r0, g0, b0 = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
mx0 = arr.max(axis=2)
mn0 = arr.min(axis=2)
s0 = np.where(mx0 > 0, (mx0 - mn0) / np.maximum(mx0, 1), 0)
blue0 = (b0 > r0 + 18) & (b0 > g0 + 8)
blue_dil = np.asarray(
    Image.fromarray((blue0 * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))
) > 0
pale0 = (mx0 > 238) & (s0 < 0.10)
target = pale0 & blue_dil
arr[target] = np.array([0x24, 0x3d, 0x88], dtype=np.float32)
head = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))

# Мягкая внутренняя тень по краю декали: без неё кожа на кромке читается
# светлой обводкой поверх волос. Затемняем RGB в полосе ~10 px у альфа-края.
img = np.asarray(head, dtype=np.float32).copy()
m_soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(radius=10)), dtype=np.float32) / 255.0
factor = 0.78 + 0.22 * np.clip(m_soft * 1.6, 0.0, 1.0)
# Тень под бородой: нижняя полоса декали темнеет к кромке, чтобы край бороды
# уходил в воротник, а не читался светлым зубчиком.
yy = np.arange(H, dtype=np.float32)[:, None]
xxg = np.arange(W, dtype=np.float32)[None, :]
band = np.clip((yy - H * 0.78) / (H * 0.22), 0.0, 1.0)
factor = factor * (1.0 - 0.22 * band)
img *= factor[..., None]
masked_head = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))

decal = masked_head.convert('RGBA')
decal.putalpha(mask)
decal = decal.resize((480, 675), Image.LANCZOS)
decal.save(os.path.join(out_dir, 'face-decal.png'), optimize=True)
decal.resize((320, 450), Image.LANCZOS).save(os.path.join(out_dir, 'face-decal-320.png'), optimize=True)

# ── Текстура «глаза закрыты» для моргания ─────────────────────────────────
# Рисуется по тому же кадру: кожа под глазом переносится на глаз, сверху тонкая
# линия века. Слой лежит поверх декали с прозрачностью вокруг глаз.
blink = decal.copy()
EYES = [(118, 315), (276, 316)]
EYE_RX, EYE_RY = 56, 30
for (cx, cy) in EYES:
    skin_patch = blink.crop((cx - EYE_RX, cy + EYE_RY, cx + EYE_RX, cy + EYE_RY * 3))
    skin_patch = skin_patch.filter(ImageFilter.GaussianBlur(2.5))
    pm = Image.new('L', (EYE_RX * 2, EYE_RY * 2), 0)
    ImageDraw.Draw(pm).ellipse((0, 0, EYE_RX * 2 - 1, EYE_RY * 2 - 1), fill=255)
    pm = pm.filter(ImageFilter.GaussianBlur(4))
    blink.paste(skin_patch, (cx - EYE_RX, cy - EYE_RY), pm)
    d2 = ImageDraw.Draw(blink)
    d2.arc((cx - EYE_RX * 0.92, cy - EYE_RY * 0.9, cx + EYE_RX * 0.92, cy + EYE_RY * 1.15),
           205, 335, fill=(122, 84, 70, 235), width=3)
    d2.arc((cx - EYE_RX * 0.95, cy - EYE_RY * 1.25, cx + EYE_RX * 0.95, cy + EYE_RY * 0.8),
           205, 335, fill=(196, 154, 136, 120), width=2)

blink_alpha = Image.new('L', blink.size, 0)
bd = ImageDraw.Draw(blink_alpha)
for (cx, cy) in EYES:
    bd.ellipse((cx - EYE_RX - 16, cy - EYE_RY - 14, cx + EYE_RX + 16, cy + EYE_RY + 14), fill=255)
blink_alpha = blink_alpha.filter(ImageFilter.GaussianBlur(9))
blink.putalpha(blink_alpha)
blink.save(os.path.join(out_dir, 'face-decal-blink.png'), optimize=True)
blink.resize((320, 450), Image.LANCZOS).save(os.path.join(out_dir, 'face-decal-blink-320.png'), optimize=True)

# Тёплый тон кожи для черепа: медиана видимых участков лба и щёк.
skin = median_color(front, (430, 360, 500, 420))
skin_shadow = tuple(int(c * 0.78) for c in skin)

# ── Портрет для витрины и фото-режима ──────────────────────────────────────
front.crop((300, 240, 700, 848)).resize((512, 778), Image.LANCZOS).save(
    os.path.join(out_dir, 'portrait.jpg'), quality=88, optimize=True)
front.crop((320, 260, 680, 810)).resize((320, 464), Image.LANCZOS).save(
    os.path.join(out_dir, 'portrait-320.jpg'), quality=86, optimize=True)

# ── Эмблема на груди (из того же кадра, круглый значок) ────────────────────
EMBLEM_BOX = (612, 800, 714, 902)        # 102 × 102, левая сторона груди
emblem = front.crop(EMBLEM_BOX).resize((160, 160), Image.LANCZOS)
em_alpha = Image.new('L', (160, 160), 0)
ImageDraw.Draw(em_alpha).ellipse((4, 4, 155, 155), fill=255)
em_alpha = em_alpha.filter(ImageFilter.GaussianBlur(3))
emblem = emblem.convert('RGBA')
emblem.putalpha(em_alpha)
emblem.save(os.path.join(out_dir, 'emblem.png'), optimize=True)

# ── Палитра ────────────────────────────────────────────────────────────────
jacket = median_color(front, (300, 900, 430, 1100))
jacket_shadow = median_color(front, (250, 950, 330, 1120))
palette = {
    'skin': hexc(skin),
    'skinShadow': hexc(skin_shadow),
    'hair': '#b6aea3',
    'hairLight': '#ded9d0',
    'beard': '#d3cfc8',
    'beardLight': '#efebe4',
    'jacket': hexc(jacket),
    'jacketShade': hexc(jacket_shadow),
    'jacketLight': hexc(tuple(min(255, int(c * 1.18)) for c in jacket)),
    'trouser': '#1b2740',
    'trim': '#f4f6fa',
    'zipper': '#8c9096',
    'emblem': '#b3322f',
    'emblemGold': '#d8a63a',
}
with open(os.path.join(out_dir, 'palette.json'), 'w', encoding='utf-8') as f:
    json.dump(palette, f, ensure_ascii=False, indent=2)
    f.write('\n')

print(json.dumps(palette, ensure_ascii=False))
print('decal:', decal.size, 'portrait:', '512x778', 'emblem:', emblem.size)
