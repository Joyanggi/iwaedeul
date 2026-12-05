"""Generate transparent, tintable muscle masks from the two original SVGs (macOS sips)."""
from copy import deepcopy
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

assets = Path(__file__).resolve().parents[1] / "assets/muscle-map"
namespace = "http://www.w3.org/2000/svg"
ET.register_namespace("", namespace)

front = ET.parse(assets / "front.svg").getroot()
outline = front.find(f"{{{namespace}}}g[@id='body']/{{{namespace}}}path")
assert outline is not None

with TemporaryDirectory() as directory:
    temporary = Path(directory) / "mask.svg"
    for face in ("front", "back"):
        root = ET.parse(assets / f"{face}.svg").getroot()
        for group in root:
            name = group.attrib["id"]
            filename = f"{face}-{name}"
            mask = ET.Element(root.tag, {"viewBox": root.attrib["viewBox"], "width": "480", "height": "864"})
            if name == "body":
                mask.append(group)
            else:
                clip = ET.SubElement(mask, f"{{{namespace}}}clipPath", {"id": "body-outline"})
                clip.append(deepcopy(outline))
                layer = ET.SubElement(mask, f"{{{namespace}}}g", {"clip-path": "url(#body-outline)"})
                layer.append(group)
            temporary.write_bytes(ET.tostring(mask))
            subprocess.run(
                ["sips", "-s", "format", "png", str(temporary), "--out", str(assets / f"{filename}.png")],
                check=True, stdout=subprocess.DEVNULL,
            )
