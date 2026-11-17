#!/usr/bin/env python3
"""Normalize the existing full-body illustration to the 370x940 rig canvas."""
from pathlib import Path
from PIL import Image, ImageOps
import argparse


def prepare_reference_sheet(front_path, output_path, size=(370, 940)):
    front_path = Path(front_path)
    if not front_path.is_file():
        raise FileNotFoundError(front_path)
    image = ImageOps.exif_transpose(Image.open(front_path)).convert("RGBA")
    fitted = ImageOps.fit(
        image,
        size,
        method=Image.Resampling.LANCZOS,
        centering=(0.5, 0.5),
    )
    background = Image.new("RGBA", size, (255, 255, 255, 255))
    background.alpha_composite(fitted)
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    background.convert("RGB").save(output_path, quality=95)
    return output_path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--front", required=True, help="Existing Gurnov full-body 2D illustration")
    parser.add_argument("--out", default="./reference_sheet_input.png")
    parser.add_argument("--width", type=int, default=370)
    parser.add_argument("--height", type=int, default=940)
    args = parser.parse_args()
    result = prepare_reference_sheet(args.front, args.out, (args.width, args.height))
    print({"status": "CREATED", "output": str(result), "size": [args.width, args.height]})


if __name__ == "__main__":
    main()
