"""Builds light game images (images/) from the originals (assets/raw/)."""
from pathlib import Path
from PIL import Image

SIZES = {'crops': 256, 'trees': 384, 'animals': 256, 'decor': 320, 'icons': 128, 'products': 192}
ROOT = Path(__file__).resolve().parent.parent

for folder, size in SIZES.items():
    out = ROOT / 'images' / folder
    out.mkdir(parents=True, exist_ok=True)
    for src in sorted((ROOT / 'assets' / 'raw' / folder).glob('*.png')):
        im = Image.open(src).convert('RGBA')
        side = max(im.size)
        # Ignore faint stray pixels, then stand the drawing on the bottom centre so
        # every image anchors the same way and keeps its relative size.
        art = im.crop(im.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox())
        if folder in ('icons', 'products'):
            side = int(max(art.size) * 1.04)
        side = max(side, *art.size)
        canvas = Image.new('RGBA', (side, side))
        y = side - art.height if folder not in ('icons', 'products') else (side - art.height) // 2
        canvas.paste(art, ((side - art.width) // 2, y))
        canvas.resize((size, size), Image.LANCZOS).save(out / (src.stem + '.webp'), quality=86, method=6)
