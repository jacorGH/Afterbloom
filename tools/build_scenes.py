"""Makes assets/scenes/*.webp: the paintings behind the prologue, the endings and the sky.

Run:  python3 tools/build_scenes.py <duelyst clone>
They are Duelyst's codex paintings (CC0), made smaller.
"""
import sys
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1]) / 'app/resources/codex'
OUT = Path(__file__).resolve().parent.parent / 'assets/scenes'
SIZE = (1280, 576)

# our name : codex chapter
SCENES = {
    'tower': 18,  # also the sky you see all over the map
    'city': 12,
    'bloom': 21,
    'comets': 22,
    'fire': 7,
    'market': 20,
    'hall': 16,
    'red': 15,
    'study': 17,
    'desert': 24,
    'crystals': 6,
}

OUT.mkdir(parents=True, exist_ok=True)
for name, chapter in SCENES.items():
    im = Image.open(SRC / f'chapter{chapter}_background@2x.jpg').convert('RGB')
    im.resize(SIZE, Image.LANCZOS).save(OUT / f'{name}.webp', quality=80, method=6)
    print(name, 'from chapter', chapter)
