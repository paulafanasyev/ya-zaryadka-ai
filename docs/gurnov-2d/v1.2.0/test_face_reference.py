import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

from apply_face_reference import (
    DEFAULT_BBOX,
    DEFAULT_TARGET,
    compose_head_layer,
    make_face_mask,
    stylize_face,
    validate_bbox,
)
from prepare_reference_sheet import prepare_reference_sheet


class FaceReferenceTests(unittest.TestCase):
    def test_default_bbox_fits_the_recovered_front_photo_dimensions(self):
        self.assertEqual(validate_bbox(DEFAULT_BBOX, (1152, 1536)), DEFAULT_BBOX)

    def test_invalid_bbox_is_rejected(self):
        with self.assertRaises(ValueError):
            validate_bbox((-1, 0, 50, 50), (100, 100))
        with self.assertRaises(ValueError):
            validate_bbox((10, 10, 10, 50), (100, 100))

    def test_face_mask_has_transparent_corners_and_opaque_center(self):
        mask = make_face_mask((370, 520))
        self.assertEqual(mask.getpixel((0, 0)), 0)
        self.assertGreater(mask.getpixel((185, 260)), 200)

    def test_stylization_preserves_rgb_dimensions(self):
        x = np.linspace(20, 230, 96, dtype=np.uint8)
        rgb = np.stack([np.tile(x, (96, 1)), np.full((96, 96), 150, np.uint8),
                        np.flipud(np.tile(x, (96, 1)))], axis=2)
        output = stylize_face(Image.fromarray(rgb), strength=0.7)
        self.assertEqual(output.mode, "RGB")
        self.assertEqual(output.size, (96, 96))

    def test_composed_head_is_rgba_and_inside_target_rectangle(self):
        face = Image.new("RGB", (370, 520), (180, 160, 145))
        layer = compose_head_layer(face)
        self.assertEqual(layer.mode, "RGBA")
        self.assertEqual(layer.size, (370, 940))
        bounds = layer.getchannel("A").getbbox()
        self.assertIsNotNone(bounds)
        x, y, width, height = DEFAULT_TARGET
        self.assertGreaterEqual(bounds[0], x)
        self.assertLessEqual(bounds[2], x + width)
        self.assertGreaterEqual(bounds[1], y)
        self.assertLessEqual(bounds[3], y + height)

    def test_reference_sheet_preparation_has_fixed_rig_dimensions(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp) / "source.png"
            output = Path(temp) / "reference_sheet_input.png"
            Image.new("RGBA", (768, 1024), (240, 245, 250, 255)).save(source)
            prepare_reference_sheet(source, output)
            result = Image.open(output)
            self.assertEqual(result.size, (370, 940))
            self.assertEqual(result.mode, "RGB")


if __name__ == "__main__":
    unittest.main()
