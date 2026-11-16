#!/usr/bin/env python3
"""Create a drawn-style Gurnov head layer from a supplied frontal reference photo.

The original photo is processed locally and is not copied into the output package.
Default crop is calibrated for the 1152x1536 frontal reference image.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import argparse
import cv2
import numpy as np


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--photo', required=True, help='User-provided frontal Gurnov photo')
    ap.add_argument('--assets', default='./gurnov-assets/assets')
    ap.add_argument('--preview', default='./gurnov-assets/previews/face_reference_preview.jpg')
    ap.add_argument('--bbox', nargs=4, type=int, default=(350, 260, 720, 780),
                    metavar=('X0', 'Y0', 'X1', 'Y1'))
    ap.add_argument('--target', nargs=4, type=int, default=(126, 4, 145, 170),
                    metavar=('X', 'Y', 'W', 'H'))
    args = ap.parse_args()

    photo = cv2.imread(args.photo)
    if photo is None:
        raise FileNotFoundError(args.photo)
    x0, y0, x1, y1 = args.bbox
    crop = photo[y0:y1, x0:x1]
    if crop.size == 0:
        raise ValueError('Empty face crop; verify --bbox')

    stylized = cv2.stylization(crop, sigma_s=100, sigma_r=0.28)
    stylized = cv2.addWeighted(stylized, 0.32, crop, 0.68, 0)
    hsv = cv2.cvtColor(stylized, cv2.COLOR_BGR2HSV)
    hsv[:190, :, 1] = (hsv[:190, :, 1].astype(np.float32) * 0.45).clip(0, 255).astype(np.uint8)
    hsv[:190, :, 2] = (hsv[:190, :, 2].astype(np.float32) * 1.06).clip(0, 255).astype(np.uint8)
    stylized = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    stylized = cv2.bilateralFilter(stylized, 7, 45, 45)
    h, w = stylized.shape[:2]

    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).polygon([
        (170, 30), (205, 32), (245, 45), (280, 70), (310, 110),
        (328, 155), (338, 210), (336, 275), (320, 330), (300, 375),
        (275, 415), (250, 455), (225, 485), (195, 500), (160, 485),
        (135, 460), (110, 430), (80, 400), (60, 360), (45, 320),
        (45, 275), (48, 225), (55, 175), (65, 135), (70, 100),
        (100, 65), (130, 40)
    ], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(1.4))

    tx, ty, tw, th = args.target
    face = Image.fromarray(cv2.cvtColor(stylized, cv2.COLOR_BGR2RGB)).resize(
        (tw, th), Image.Resampling.LANCZOS)
    mask = mask.resize((tw, th), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (370, 940), (0, 0, 0, 0))
    canvas.paste(face, (tx, ty))
    alpha = Image.new('L', (370, 940), 0)
    alpha.paste(mask, (tx, ty))
    canvas.putalpha(alpha)

    assets = Path(args.assets)
    assets.mkdir(parents=True, exist_ok=True)
    canvas.save(assets / 'head_photo_stylized.png', optimize=True)
    drawn = assets / 'head_drawn_backup.png'
    if (assets / 'head.png').exists() and not drawn.exists():
        Image.open(assets / 'head.png').convert('RGBA').save(drawn, optimize=True)
    canvas.save(assets / 'head.png', optimize=True)

    preview_path = Path(args.preview)
    preview_path.parent.mkdir(parents=True, exist_ok=True)
    source = Image.open(assets / 'character_front_cutout.png').convert('RGBA')
    erase = Image.new('L', source.size, 0)
    ImageDraw.Draw(erase).polygon([
        (118, 0), (272, 0), (286, 48), (278, 130), (255, 154),
        (234, 170), (210, 179), (190, 180), (166, 170), (142, 154),
        (116, 130), (108, 48)
    ], fill=255)
    source.putalpha(ImageChops.subtract(source.getchannel('A'), erase))
    neck_layer = assets / 'neck.png'
    if neck_layer.exists():
        source.alpha_composite(Image.open(neck_layer).convert('RGBA'))
    source.alpha_composite(canvas)
    bg = Image.new('RGBA', source.size, (255, 255, 255, 255))
    bg.alpha_composite(source)
    bg.resize((555, 1410), Image.Resampling.LANCZOS).convert('RGB').save(preview_path, quality=95)
    print({'status': 'CREATED', 'head_layer': str(assets / 'head.png'),
           'source_photo_not_copied': True, 'target': [tx, ty, tw, th]})


if __name__ == '__main__':
    main()
