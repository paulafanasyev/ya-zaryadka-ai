#!/usr/bin/env python3
"""Structural acceptance checks for a code-only SVG character."""
import argparse,re,sys,xml.etree.ElementTree as ET
from pathlib import Path
NS={"s":"http://www.w3.org/2000/svg"}
FORBIDDEN={"image","foreignObject","script"}
def validate(path):
    root=ET.parse(path).getroot(); errors=[]
    if not root.tag.endswith("svg"): errors.append("root element is not svg")
    if not root.get("viewBox"): errors.append("missing viewBox")
    for node in root.iter():
        tag=node.tag.rsplit("}",1)[-1]
        if tag in FORBIDDEN: errors.append(f"forbidden element: {tag}")
        for key,value in node.attrib.items():
            if key.rsplit("}",1)[-1].lower() in {"href","src"} and re.search(r"\.(png|jpe?g|webp|gif|mp4|webm)(?:$|[?#])",value,re.I):
                errors.append(f"raster/video reference: {value}")
    count=len(root.findall(".//s:path",NS))
    if count<50: errors.append(f"too few paths: {count}")
    return errors,count
if __name__=="__main__":
    ap=argparse.ArgumentParser(); ap.add_argument("svg"); a=ap.parse_args()
    errors,count=validate(Path(a.svg))
    if errors: print("FAIL\n"+"\n".join(errors)); sys.exit(1)
    print(f"PASS: valid SVG, {count} paths, no raster/video embeds or links")
