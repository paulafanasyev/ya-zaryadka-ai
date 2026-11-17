#!/usr/bin/env python3
"""Build a drawn-style head layer from the user's frontal Gurnov photo.

The input photo is used locally and is never copied into the output package.
The profile photo remains a separate visual guide for manual silhouette review.
"""
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFilter, ImageChops
import argparse
import json
import cv2
import numpy as np


REFERENCE_CROP_SIZE = (370, 520)
DEFAULT_BBOX = (350, 260, 720, 780)
DEFAULT_TARGET = (131, 2, 130, 182)
DEFAULT_CANVAS = (370, 940)

FACE_POLYGON = [
    (170, 30), (205, 32), (245, 45), (280, 70), (310, 110),
    (328, 155), (338, 210), (336, 275), (320, 330), (300, 375),
    (275, 415), (250, 455), (225, 485), (195, 500), (160, 485),
    (135, 460), (110, 430), (80, 400), (60, 360), (45, 320),
    (45, 275), (48, 225), (55, 175), (65, 135), (70, 100),
    (100, 65), (130, 40)
]


def load_photo(path):
    image = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    return image


def validate_bbox(bbox, image_size):
    x0, y0, x1, y1 = [int(value) for value in bbox]
    width, height = image_size
    if x0 < 0 or y0 < 0 or x1 > width or y1 > height or x1 <= x0 or y1 <= y0:
        raise ValueError(
            "Invalid crop box %r for image size %r" % ((x0, y0, x1, y1), image_size)
        )
    return (x0, y0, x1, y1)


def make_face_mask(size):
    width, height = size
    sx = width / float(REFERENCE_CROP_SIZE[0])
    sy = height / float(REFERENCE_CROP_SIZE[1])
    mask = Image.new("L", size, 0)
    points = [(round(x * sx), round(y * sy)) for x, y in FACE_POLYGON]
    ImageDraw.Draw(mask).polygon(points, fill=255)
    blur = max(0.5, 1.2 * min(sx, sy))
    return mask.filter(ImageFilter.GaussianBlur(blur))


def stylize_face(crop_rgb, strength=0.72, sigma_s=80, sigma_r=0.22):
    if not 0.0 <= strength <= 1.0:
        raise ValueError("stylize strength must be between 0 and 1")
    rgb = np.asarray(crop_rgb.convert("RGB"), dtype=np.uint8)
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    smoothed = cv2.bilateralFilter(bgr, 9, 55, 55)
    drawn = cv2.stylization(smoothed, sigma_s=float(sigma_s), sigma_r=float(sigma_r))
    mixed = cv2.addWeighted(drawn, float(strength), smoothed, 1.0 - float(strength), 0)

    gray = cv2.cvtColor(smoothed, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 48, 118)
    edge_strength = cv2.GaussianBlur(edges, (3, 3), 0).astype(np.float32) / 255.0
    edge_strength = np.clip(edge_strength * 0.13, 0.0, 0.13)
    mixed = mixed.astype(np.float32) * (1.0 - edge_strength[:, :, None])
    mixed = np.clip(mixed, 0, 255).astype(np.uint8)
    return Image.fromarray(cv2.cvtColor(mixed, cv2.COLOR_BGR2RGB))


def compose_head_layer(face_rgb, target=DEFAULT_TARGET, canvas_size=DEFAULT_CANVAS):
    x, y, target_width, target_height = [int(value) for value in target]
    canvas_width, canvas_height = [int(value) for value in canvas_size]
    if x < 0 or y < 0 or target_width <= 0 or target_height <= 0:
        raise ValueError("Invalid target rectangle")
    if x + target_width > canvas_width or y + target_height > canvas_height:
        raise ValueError("Target rectangle exceeds rig canvas")

    fitted = ImageOps.contain(
        face_rgb.convert("RGB"),
        (target_width, target_height),
        method=Image.Resampling.LANCZOS,
    )
    mask = make_face_mask(face_rgb.size).resize(
        fitted.size, Image.Resampling.LANCZOS
    )
    face = fitted.convert("RGBA")
    face.putalpha(mask)

    offset_x = x + (target_width - fitted.width) // 2
    offset_y = y + (target_height - fitted.height) // 2
    layer = Image.new("RGBA", (canvas_width, canvas_height), (0, 0, 0, 0))
    layer.alpha_composite(face, (offset_x, offset_y))
    return layer


def create_composite_preview(front_path, head_layer, assets_dir, preview_path):
    front = Image.open(front_path).convert("RGBA")
    if front.size != head_layer.size:
        raise ValueError("Front cutout and head layer must have identical dimensions")

    erase = Image.new("L", front.size, 0)
    ImageDraw.Draw(erase).polygon([
        (118, 0), (272, 0), (286, 48), (278, 130), (255, 154),
        (234, 170), (210, 179), (190, 180), (166, 170), (142, 154),
        (116, 130), (108, 48)
    ], fill=255)
    front.putalpha(ImageChops.subtract(front.getchannel("A"), erase))

    neck_path = Path(assets_dir) / "neck.png"
    if neck_path.is_file():
        front.alpha_composite(Image.open(neck_path).convert("RGBA"))
    front.alpha_composite(head_layer)

    background = Image.new("RGBA", front.size, (255, 255, 255, 255))
    background.alpha_composite(front)
    preview_path = Path(preview_path)
    preview_path.parent.mkdir(parents=True, exist_ok=True)
    background.convert("RGB").save(preview_path, quality=95)
    return preview_path


def apply_reference(photo_path, assets_dir, preview_path,
                    bbox=DEFAULT_BBOX, target=DEFAULT_TARGET,
                    stylize_strength=0.72):
    photo_path = Path(photo_path)
    assets_dir = Path(assets_dir)
    if not photo_path.is_file():
        raise FileNotFoundError(photo_path)
    if not assets_dir.is_dir():
        raise FileNotFoundError("Assets directory not found: %s" % assets_dir)

    front_path = assets_dir / "character_front_cutout.png"
    original_head_path = assets_dir / "head.png"
    if not front_path.is_file() or not original_head_path.is_file():
        raise FileNotFoundError(
            "Expected character_front_cutout.png and head.png in assets directory"
        )

    photo = load_photo(photo_path)
    crop_box = validate_bbox(bbox, photo.size)
    crop = photo.crop(crop_box)
    drawn_face = stylize_face(crop, strength=stylize_strength)
    head_layer = compose_head_layer(drawn_face, target=target)

    backup = assets_dir / "head_drawn_backup.png"
    if not backup.exists():
        Image.open(original_head_path).convert("RGBA").save(backup, optimize=True)
    head_layer.save(assets_dir / "head_photo_stylized.png", optimize=True)
    head_layer.save(original_head_path, optimize=True)

    preview = create_composite_preview(
        front_path, head_layer, assets_dir, preview_path
    )
    report = {
        "status": "CREATED",
        "source_photo_filename": photo_path.name,
        "source_photo_copied": False,
        "source_photo_dimensions": list(photo.size),
        "crop_box": list(crop_box),
        "target_rect": list(target),
        "stylize_strength": float(stylize_strength),
        "head_layer_size": list(head_layer.size),
        "fallback_head_preserved": backup.is_file(),
        "likeness_1_to_1": "NOT_PROVEN",
        "manual_review_required": True
    }
    (assets_dir / "face_reference_report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return report, preview


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--photo", required=True, help="User-provided frontal Gurnov photo")
    parser.add_argument("--assets", default="./build/assets")
    parser.add_argument("--preview", default="./build/previews/face_reference_preview.jpg")
    parser.add_argument("--bbox", nargs=4, type=int, default=DEFAULT_BBOX)
    parser.add_argument("--target", nargs=4, type=int, default=DEFAULT_TARGET)
    parser.add_argument("--stylize-strength", type=float, default=0.72)
    args = parser.parse_args()

    report, preview = apply_reference(
        args.photo, args.assets, args.preview,
        bbox=args.bbox, target=args.target,
        stylize_strength=args.stylize_strength
    )
    print(json.dumps({**report, "preview": str(preview)}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
