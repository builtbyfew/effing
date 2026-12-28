"""Makes the pictures and the colour font that the fixtures draw. Needs Pillow and fonttools; run
once, by hand."""

from math import hypot
from pathlib import Path

from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.subset import Subsetter
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw

here = Path(__file__).parent

# A photo stand-in: smooth sky and ground, a hard edge and a house.
photo = Image.new("RGB", (240, 160))
for y in range(160):
    for x in range(240):
        photo.putpixel(
            (x, y),
            (90 + x // 3, 150 + y // 2, 230 - y // 3)
            if y < 100
            else (60 + x // 4, 140 - (y - 100), 60),
        )
draw = ImageDraw.Draw(photo)
draw.rectangle((90, 60, 170, 125), fill=(240, 232, 215))
draw.polygon([(80, 62), (130, 25), (180, 62)], fill=(176, 58, 46))
draw.rectangle((122, 90, 142, 125), fill=(70, 50, 40))
draw.ellipse((15, 12, 47, 44), fill=(255, 225, 120))
photo.save(here / "photo.jpg", quality=92, subsampling=0)

# The same, stored on its side: orientation 6 says to turn it a quarter right.
exif = Image.Exif()
exif[0x0112] = 6
photo.rotate(90, expand=True).save(
    here / "rotated.jpg", quality=92, subsampling=0, exif=exif
)

ring = Image.new("RGBA", (120, 120))
for y in range(120):
    for x in range(120):
        distance = abs(hypot(x - 59.5, y - 59.5) - 42)
        alpha = max(0.0, min(1.0, (16 - distance) / 8))
        ring.putpixel((x, y), (230, 70 + x, 90 + y, round(255 * alpha)))
ring.save(here / "ring.png", optimize=True)
ring.save(here / "ring.webp", lossless=True)

colours = [(230, 57, 70), (241, 250, 238), (69, 123, 157), (255, 183, 3)]
pixels = Image.new("RGB", (4, 4))
for y in range(4):
    for x in range(4):
        pixels.putpixel((x, y), colours[(x + 2 * y + y // 2) % 4])
pixels.save(here / "pixels.png", optimize=True)

# Drawn smaller, it only keeps its colour when all of its pixels count.
wall = Image.new("RGB", (320, 240), (240, 232, 215))
draw = ImageDraw.Draw(wall)
for row in range(60):
    for brick in range(-1, 54):
        left, top = 6 * brick + 3 * (row % 2), 4 * row
        colour = (176, 58 + 40 * (brick % 3 == 0), 46)
        draw.rectangle((left, top, left + 4, top + 2), fill=colour)
draw.rectangle((160, 0, 319, 119), fill=(29, 53, 87))
for line in range(20):
    draw.line((160, 6 * line, 319, 6 * line + 3), fill=(255, 255, 255))
wall.save(here / "wall.png", optimize=True)

(here / "logo.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60" viewBox="0 0 50 30">\n'
    '  <rect width="50" height="30" rx="6" fill="#1d3557"/>\n'
    '  <path d="M8 22 18 8l10 14z" fill="#ffb703"/>\n'
    '  <circle cx="37" cy="15" r="7" fill="none" stroke="#e63946" stroke-width="3"/>\n'
    "</svg>\n"
)

# "A" and "B" of Arimo, each over a ring, its "O": two layers that overlap.
font = TTFont(here / "fonts" / "Arimo-Regular.woff")
subsetter = Subsetter()
subsetter.populate(text="ABO")
subsetter.subset(font)
a, b, o = (font.getBestCmap()[ord(letter)] for letter in "ABO")
font["COLR"] = buildCOLR({a: [(o, 0), (a, 1)], b: [(o, 2), (b, 1)]}, version=0)
palette = [(230, 57, 70), (29, 53, 87), (255, 183, 3)]
font["CPAL"] = buildCPAL([[(r / 255, g / 255, b / 255, 1) for r, g, b in palette]])
for name in font["name"].names:
    if name.nameID in (1, 3, 4, 6):
        name.string = "SuiteColors"
font.flavor = "woff"
font.save(here / "fonts" / "SuiteColors.woff")
