"""Make a 480px-wide WebP copy of every photo in images/ as images/w480/<name>.webp.
Cards and tiles show photos at 150-400 CSS px; app.js offers this copy in srcset so phones skip the full-size file.
Run after adding photos by hand: python scripts/make_image_variants.py  (admin uploads make their own copy)."""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'images'
OUT = SRC / 'w480'
OUT.mkdir(exist_ok=True)
made = 0
for f in sorted(SRC.iterdir()):
    if f.suffix.lower() not in ('.webp', '.jpg', '.jpeg', '.png') or not f.is_file():
        continue
    dest = OUT / (f.stem + '.webp')
    if dest.exists() and dest.stat().st_mtime >= f.stat().st_mtime:
        continue
    with Image.open(f) as im:
        im.load()
        if im.mode not in ('RGB', 'RGBA'):
            im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
        if im.width > 480:
            im = im.resize((480, round(im.height * 480 / im.width)), Image.LANCZOS)
        im.save(dest, 'WEBP', quality=78, method=6)
    made += 1
# self-check: every source photo has its copy
missing = [f.name for f in SRC.iterdir() if f.is_file() and f.suffix.lower() in ('.webp', '.jpg', '.jpeg', '.png') and not (OUT / (f.stem + '.webp')).exists()]
assert not missing, missing
print(f'w480 copies made: {made}; total {len(list(OUT.glob("*.webp")))}')
sys.exit(0)
