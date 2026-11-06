# -*- coding: utf-8 -*-
"""Генерация ассетов цифрового аватара Владимира Гурного из референсных фото.

Источник фото: архив владельца проекта (Яндекс.Диск). Скрипт не входит в
рантайм: он один раз готовит финальные ассеты. Запуск:
  python scripts/gurny-avatar.py <папка с фото> <выходная папка>

Лицо берётся с нейтрального фронтального кадра 49-13 (глаза на одной линии,
рот закрыт): маска повторяет овал лица, виски и волосы исключены, чтобы на
3D-модели не появлялись серые полосы от волос на фото. Плечи/грудь/эмблема —
из того же кадра, палитра — медианы по маскам кожи и куртки.
"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import json, os, sys

src_dir = sys.argv[1] if len(sys.argv) > 1 else '.'
out_dir = sys.argv[2] if len(sys.argv) > 2 else '.'
os.makedirs(out_dir, exist_ok=True)

FRONT = os.path.join(src_dir, 'PHOTO-2026-11-04-10-09-49-13.jpg')   # нейтраль, фронт
front = Image.open(FRONT).convert('RGB')


def median_color(im, box, mask=None):
    region = im.crop(box)
    if mask is not None:
        m = mask.crop(box)
        region = Image.composite(region, Image.new('RGB', region.size), m)
        data = [p for p, a in zip(region.getdata(), m.getdata()) if a > 128]
    else:
        data = list(region.getdata())
    n = len(data)
    return tuple(sorted(p[i] for p in data)[n // 2] for i in range(3))


def hexc(rgb):
    return '#%02x%02x%02x' % rgb


# ── Фото-декаль лица ───────────────────────────────────────────────────────
# Овал лица: лоб (верх чуть срезан — его закрывает 3D-причёска), виски, щёки,
# борода. Координаты заданы в пикселях кадра 960×1280.
FACE_BOX = (330, 318, 592, 668)          # 262 × 350
face = front.crop(FACE_BOX)
W, H = face.size

mask = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(mask)
# Точки овала в координатах кропа. Верхние углы срезаны сильнее: там на фото
# уже седые волосы висков, из-за которых появлялись серые полосы.
pts = [
    (52, 2), (112, 0), (172, 2),          # верх (закрывается волосами 3D)
    (196, 26), (211, 70), (218, 118),     # правый висок
    (217, 166), (210, 214), (196, 258),   # правая щека/борода
    (172, 296), (142, 322), (112, 331),   # подбородок/низ бороды
    (82, 322), (52, 296), (28, 258),      # левая борода
    (14, 214), (7, 166), (6, 118),        # левый висок
    (13, 70), (28, 26)
]
d.polygon(pts, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(radius=W * 0.045))
# Края не должны доходить до границы кропа: 1 px прозрачности по периметру.
edge = Image.new('L', (W, H), 0)
ImageDraw.Draw(edge).rectangle((1, 1, W - 2, H - 2), fill=255)
edge = edge.filter(ImageFilter.GaussianBlur(radius=W * 0.012))
mask = ImageChops.multiply(mask, edge)

decal = face.convert('RGBA')
decal.putalpha(mask)
decal = decal.resize((450, 690), Image.LANCZOS)
decal.save(os.path.join(out_dir, 'face-decal.png'), optimize=True)
decal.resize((320, 491), Image.LANCZOS).save(os.path.join(out_dir, 'face-decal-320.png'), optimize=True)

# ── Текстура «глаза закрыты» для моргания ─────────────────────────────────
# Рисуется по тому же кадру: кожа над/под глазом переносится на глаз, сверху
# тонкая линия века. Слой лежит поверх декали с прозрачностью вокруг глаз,
# поэтому моргание не требует 3D-век и не ломает фото.
blink = decal.copy()
EYES = [(118, 240), (328, 242)]
EYE_RX, EYE_RY = 58, 30
for (cx, cy) in EYES:
    skin_patch = blink.crop((cx - EYE_RX, cy + EYE_RY, cx + EYE_RX, cy + EYE_RY * 3))
    skin_patch = skin_patch.filter(ImageFilter.GaussianBlur(2.5))
    pm = Image.new('L', (EYE_RX * 2, EYE_RY * 2), 0)
    ImageDraw.Draw(pm).ellipse((0, 0, EYE_RX * 2 - 1, EYE_RY * 2 - 1), fill=255)
    pm = pm.filter(ImageFilter.GaussianBlur(4))
    blink.paste(skin_patch, (cx - EYE_RX, cy - EYE_RY), pm)
    d2 = ImageDraw.Draw(blink)
    # верхнее веко: тёмная дуга и лёгкая тень над ней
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
blink.resize((320, 491), Image.LANCZOS).save(os.path.join(out_dir, 'face-decal-blink-320.png'), optimize=True)

# Тёплый тон кожи для черепа: берём медиану видимых участков лба и щёк, чтобы
# край декали не выделялся на материале головы.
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
# Круглая альфа: на куртке не должно оставаться квадратной наклейки.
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
print('decal:', decal.size, 'portrait:', '512x986', 'emblem:', emblem.size)
