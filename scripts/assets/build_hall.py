"""Packs the real LINGUISTICS screens into one sheet for the hall in the tunnel.

    python3 scripts/assets/build_hall.py
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2] / "public"
src = root / "work/linguistics"
sheet = Image.new("RGB", (2048, 2048), "#0b0909")
AT = {
    "screen-home": (0, 0, 1024, 640), "screen-studio": (1024, 0, 1024, 640), "screen-miss": (0, 640, 1024, 640),
    "look-evening": (1024, 640, 480, 640), "look-business-casual": (1504, 640, 480, 640),
    "phone-look": (0, 1280, 355, 768), "phone-chat": (355, 1280, 355, 768), "phone-dna": (710, 1280, 355, 768), "phone-home": (1065, 1280, 355, 768),
}
for name, (x, y, w, h) in AT.items():
    sheet.paste(Image.open(src / f"{name}.webp").convert("RGB").resize((w, h), Image.LANCZOS), (x, y))
sheet.save(root / "textures/hall.webp", quality=78, method=6)
print("hall.webp", (root / "textures/hall.webp").stat().st_size)
