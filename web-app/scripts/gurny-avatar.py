# -*- coding: utf-8 -*-
"""Генерация ассетов цифрового аватара Владимира Гурного из референсных фото.

Источник фото: архив владельца проекта (Яндекс.Диск). Скрипт не входит в
рантайм: он один раз готовит финальные ассеты. Запуск:
  python scripts/gurny-avatar.py <папка с фото> <выходная папка>
"""
from PIL import Image, ImageDraw, ImageFilter
import json, os, sys

src_dir = sys.argv[1] if len(sys.argv) > 1 else '.'
out_dir = sys.argv[2] if len(sys.argv) > 2 else '.'
os.makedirs(out_dir, exist_ok=True)

FRONT = os.path.join(src_dir, 'PHOTO-2026-11-04-10-09-49-16.jpg')   # улыбка, фронт
PROFILE = os.path.join(src_dir, 'PHOTO-2026-11-04-10-09-49-5.jpg')    # профиль
front = Image.open(FRONT).convert('RGB')
profile = Image.open(PROFILE).convert('RGB')

def median_color(im, box):
    region = im.crop(box).resize((24, 24))
    px = list(region.get_flattened_data()) if hasattr(region, 'get_flattened_data') else list(region.getdata())
    n = len(px)
    return tuple(sorted(p[i] for p in px)[n // 2] for i in range(3))

def hexc(rgb):
    return '#%02x%02x%02x' % rgb

# ── Фото-декаль лица: внутренняя область (кожа, борода, губы), без фона ─────
FACE_BOX = (392, 400, 600, 682)     # 208 × 282, только лицо внутри силуэта
face = front.crop(FACE_BOX)
scale = 2
face = face.resize((face.width * scale, face.height * scale), Image.LANCZOS)

mask = Image.new('L', face.size, 0)
draw = ImageDraw.Draw(mask)
ix = int(face.width * 0.10)   # по бокам сильнее, чтобы не зацепить фон/куртку
iy = int(face.height * 0.045)
draw.ellipse((ix, iy, face.width - ix, face.height - iy), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(radius=face.width * 0.030))
decal = face.convert('RGBA')
decal.putalpha(mask)
decal.save(os.path.join(out_dir, 'face-decal.png'), optimize=True)
decal.resize((320, 455), Image.LANCZOS).save(os.path.join(out_dir, 'face-decal-320.png'), optimize=True)

# ── Портрет для витрины и фото-режима ──────────────────────────────────────
portrait = front.crop((280, 250, 740, 950)).resize((512, 778), Image.LANCZOS)
portrait.save(os.path.join(out_dir, 'portrait.jpg'), quality=88, optimize=True)
front.crop((300, 280, 700, 860)).resize((320, 464), Image.LANCZOS).save(
    os.path.join(out_dir, 'portrait-320.jpg'), quality=86, optimize=True)

# ── Эмблема на груди ────────────────────────────────────────────────────────
front.crop((583, 768, 662, 850)).resize((160, 160), Image.LANCZOS).save(
    os.path.join(out_dir, 'emblem.png'), optimize=True)

# ── Палитра: сэмплы из фото, седина скорректирована вручную ─────────────────
skin = median_color(front, (425, 520, 480, 560))
jacket = median_color(front, (320, 900, 430, 1050))
jacket_shadow = median_color(front, (250, 950, 320, 1100))
palette = {
    'skin': hexc(skin),                                   # тёплый тон кожи
    'skinShadow': hexc(tuple(int(c * 0.72) for c in skin)),
    'hair': '#c6c2ba',                                     # седые волосы (перекрыто светом фото)
    'hairLight': '#e4e1da',
    'beard': '#cfcbc3',
    'beardLight': '#ece9e2',
    'jacket': hexc(jacket),                                # королевский синий куртки
    'jacketShade': hexc(jacket_shadow),
    'jacketLight': hexc(tuple(min(255, int(c * 1.16)) for c in jacket)),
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
print('decal:', decal.size, 'portrait:', portrait.size)
