#!/usr/bin/env python3
"""Validate Gurnov 2D v1.1.0 rig layers and five GIF cycles."""
from pathlib import Path
from PIL import Image, ImageSequence
import argparse
import json
import numpy as np


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default='./gurnov-assets')
    args = ap.parse_args()
    root = Path(args.root)
    assets = root / 'assets'
    previews = root / 'previews'
    rig = json.loads((assets / 'rig.json').read_text(encoding='utf-8'))
    assert rig.get('version') == '1.1.0'
    pngs = list(assets.glob('*.png'))
    assert len(pngs) in (18, 20), f'expected 18 standard or 20 photo-head PNGs, got {len(pngs)}'
    assert all(Image.open(p).mode == 'RGBA' for p in pngs), 'all layers must be RGBA'
    photo_head = (assets / 'head_photo_stylized.png').exists()
    if photo_head:
        assert (assets / 'head_drawn_backup.png').exists(), 'photo head needs fallback drawn head'
    cycles = {}
    for name in ('presenter', 'arm_raise', 'march', 'squat', 'side_bend'):
        im = Image.open(previews / (name + '.gif'))
        durations, frames = [], []
        for frame in ImageSequence.Iterator(im):
            frames.append(frame.convert('RGB'))
            durations.append(int(frame.info.get('duration', 0)))
        assert im.size == (500, 1100), f'{name}: bad canvas {im.size}'
        assert len(frames) == 48, f'{name}: expected 48 frames, got {len(frames)}'
        assert set(durations) == {40, 50}, f'{name}: unexpected frame timing {set(durations)}'
        assert sum(durations) == 2000, f'{name}: expected 2000ms total, got {sum(durations)}'
        mae = float(np.abs(np.asarray(frames[0], dtype=np.int16) -
                           np.asarray(frames[-1], dtype=np.int16)).mean())
        cycles[name] = {'frames': len(frames), 'duration_ms': sum(durations),
                        'average_fps': round(len(frames) / (sum(durations) / 1000), 3),
                        'first_last_frame_mae': round(mae, 3)}
    result = {'status': 'PASS', 'version': '1.1.0', 'rig_layers': len(rig['layers']),
              'png_files': len(pngs), 'photo_derived_head': photo_head, 'cycles': cycles}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    (previews / 'validation_report_v110.json').write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
