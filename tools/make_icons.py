"""Icons for The Crossing. Run: python tools/make_icons.py"""
from PIL import Image, ImageDraw
import os, math

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "img")

def icon(size):
    S = size * 4
    img = Image.new("RGB", (S, S), (26, 12, 6))
    d = ImageDraw.Draw(img)
    # sky bands
    for y in range(int(S * 0.72)):
        t = y / (S * 0.72)
        d.line([(0, y), (S, y)], fill=(int(232 - 12 * t), int(160 - 40 * t), int(74 - 20 * t)))
    # sun
    cx, cy, r = int(S * 0.66), int(S * 0.42), int(S * 0.17)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 236, 190))
    # sea
    d.rectangle([0, int(S * 0.66), S, int(S * 0.78)], fill=(72, 150, 150))
    # sand
    d.rectangle([0, int(S * 0.78), S, S], fill=(168, 69, 28))
    # palm
    bx, by = int(S * 0.34), int(S * 0.79)
    d.line([(bx, by), (bx - int(S * 0.02), by - int(S * 0.30))], fill=(30, 16, 40), width=max(4, S // 70))
    tx, ty = bx - int(S * 0.02), by - int(S * 0.30)
    for i in range(7):
        a = math.radians(-165 + i * 26)
        ex = tx + math.cos(a) * S * 0.16
        ey = ty + math.sin(a) * S * 0.10
        d.line([(tx, ty), (ex, ey)], fill=(30, 16, 40), width=max(4, S // 80))
    # runner silhouette
    rx, ry = int(S * 0.60), int(S * 0.80)
    hh = int(S * 0.20)
    d.ellipse([rx - hh * 0.13, ry - hh * 1.05, rx + hh * 0.13, ry - hh * 0.79], fill=(24, 10, 6))
    d.polygon([(rx - hh * 0.16, ry - hh * 0.80), (rx + hh * 0.16, ry - hh * 0.80),
               (rx + hh * 0.10, ry), (rx - hh * 0.10, ry)], fill=(24, 10, 6))
    d.line([(rx - hh * 0.06, ry), (rx + hh * 0.22, ry - hh * 0.02)], fill=(24, 10, 6), width=max(5, S // 60))
    d.line([(rx + hh * 0.06, ry), (rx - hh * 0.24, ry - hh * 0.06)], fill=(24, 10, 6), width=max(5, S // 60))
    return img.resize((size, size), Image.LANCZOS)

for s in (192, 512):
    p = os.path.join(OUT, f"icon-{s}.png")
    icon(s).save(p, optimize=True)
    print(p, os.path.getsize(p))
