#!/usr/bin/env python3
"""Validate a generated Gurnov v0.9 asset package."""
from pathlib import Path
from PIL import Image, ImageSequence
import argparse, json, sys

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--root",default="./gurnov-assets")
    args=ap.parse_args()
    root=Path(args.root); assets=root/"assets"; previews=root/"previews"
    rig=json.loads((assets/"rig.json").read_text(encoding="utf-8"))
    assert rig.get("version")=="0.9.0", "rig version mismatch"
    expected_pngs=18
    pngs=list(assets.glob("*.png"))
    assert len(pngs)==expected_pngs, f"expected {expected_pngs} PNGs, got {len(pngs)}"
    assert all(Image.open(p).mode=="RGBA" for p in pngs), "PNG without RGBA"
    results={}
    for name in ("presenter","arm_raise","march","squat","side_bend"):
        image=Image.open(previews/(name+".gif"))
        durations=[]; frames=0
        for frame in ImageSequence.Iterator(image):
            frames+=1
            durations.append(int(frame.info.get("duration",0)))
        assert image.size==(370,1100), f"{name}: wrong canvas {image.size}"
        assert frames==48, f"{name}: expected 48 frames, got {frames}"
        assert set(durations)=={40}, f"{name}: expected 40 ms frames, got {set(durations)}"
        results[name]={"frames":frames,"size":list(image.size),"frame_ms":40}
    print(json.dumps({"status":"PASS","version":"0.9.0","pngs":len(pngs),"cycles":results},ensure_ascii=False,indent=2))
if __name__=="__main__": main()
