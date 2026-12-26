"""Draws the pixel frames around panels and buttons, and the app icons.

Run:  python3 tools/build_frames.py <duelyst clone>
"""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
sys.path.insert(0, str(Path(__file__).parent))
from paint import Pic, mix, shade, rgb

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/art'
UP = 6  # drawn big, so the pixels stay sharp on every phone


def frame(name, fill, dark, line, light, pin=None, cut=3, alpha=244):
    """A 24 x 24 frame. The middle 8 x 8 stretches; the corners never do."""
    n = 24
    p = Pic(n, n)
    for y in range(n):
        for x in range(n):
            a, b = min(x, n - 1 - x), min(y, n - 1 - y)
            if a + b < cut:
                continue
            edge = a + b == cut or (min(a, b) == 0)
            inner = a + b == cut + 1 or (min(a, b) == 1 and a + b > cut)
            if edge:
                p.set(x, y, dark, 255)
            elif inner:
                p.set(x, y, light if (y < n / 2 and b <= a) else line, 255)
            else:
                p.set(x, y, mix(fill, dark, 0.5) if min(a, b) == 2 else fill, alpha)
    if pin:
        for x, y in ((3, 3), (n - 4, 3), (3, n - 4), (n - 4, n - 4)):
            p.set(x, y, pin)
            p.set(x, y + (1 if y < n / 2 else -1), shade(pin, 0.6))
    im = p.image().resize((n * UP, n * UP), 0)
    im.save(OUT / f'{name}.png')


frame('frame', '#1d1433', '#0b0716', '#5b4880', '#8d77b4', '#ffd79a')
frame('frame-talk', '#1a1230', '#0b0716', '#6d5a90', '#c9a24a', '#ffe9b8', alpha=238)
frame('btn', '#37265a', '#0b0716', '#6d5a90', '#a48fcb')
frame('btn-hot', '#c9883c', '#2a1020', '#ffd79a', '#fff3cf')
frame('btn-bad', '#7a2742', '#1c0716', '#d8586a', '#ffa08c')
frame('slot', '#140d26', '#0b0716', '#46366a', '#5f4c86', cut=2)
frame('slot-on', '#2b3f5c', '#0b0716', '#7ff4ea', '#d8fff8', cut=2)
frame('chip', '#241842', '#0b0716', '#4c3a70', '#6d5a90', cut=2)


# ------------------------------------------------------------------ app icons
def icon():
    src = Path(sys.argv[1]) / 'app/resources/codex/chapter18_background@2x.jpg'
    art = Image.open(src).convert('RGB').crop((1310, 20, 2130, 840))
    art = ImageEnhance.Contrast(art).enhance(1.12)
    art = ImageEnhance.Color(art).enhance(1.2)
    size = 1024
    im = art.resize((size, size), Image.LANCZOS)
    # the hero, standing in front of the broken Crown
    import json
    data = json.load(open(OUT / 'units.json'))
    sheet = Image.open(OUT / 'units.webp').convert('RGBA')
    x, y, w, h, ox, oy = data['frames'][data['units']['sleeper']['a']['breathing'][0]]
    k = 13
    hero = sheet.crop((x, y, x + w, y + h)).resize((w * k, h * k), 0)
    ground = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(ground)
    d.ellipse((-260, 850, size + 260, 1500), fill=(58, 22, 60, 255))
    d.ellipse((-260, 868, size + 260, 1500), fill=(110, 38, 76, 255))
    for i in range(70):
        gx = i * 15 + (i * 7919) % 11
        gy = 868 + abs(gx - 512) ** 2 / 9000
        tall = 26 + (i * 104729) % 44
        d.polygon([(gx - 9, gy + 14), (gx + ((i * 31) % 17) - 8, gy - tall), (gx + 9, gy + 14)], fill=(150 + i % 5 * 14, 52 + i % 4 * 9, 88, 255))
    im = im.convert('RGBA')
    hx, hy = (size - hero.width) // 2 + 10, 905 - hero.height
    glow = Image.new('RGBA', (size, size))
    glow.paste((255, 215, 154, 170), (hx, hy), hero)
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(26)))
    im.alpha_composite(ground)
    im.alpha_composite(hero, (hx, hy))
    front = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(front)
    for i in range(46):
        gx = i * 23 + (i * 7907) % 17
        gy = 960 + abs(gx - 512) ** 2 / 12000
        d.polygon([(gx - 13, gy + 90), (gx + ((i * 37) % 21) - 10, gy - 40 - (i * 13) % 34), (gx + 13, gy + 90)], fill=(66 + i % 4 * 12, 22 + i % 3 * 6, 62, 255))
    im.alpha_composite(front)
    im = im.convert('RGB')
    for s, name in ((512, 'icon-512'), (192, 'icon-192'), (180, 'apple-touch-icon'), (32, 'favicon')):
        im.resize((s, s), Image.LANCZOS).save(ROOT / f'assets/icons/{name}.png')
    # Android may crop a maskable icon to a circle, so this one has more room around the hero
    wide = Image.new('RGB', (1280, 1280), (60, 24, 62))
    wide.paste(im.resize((1280, 1280), Image.LANCZOS).filter(ImageFilter.GaussianBlur(40)), (0, 0))
    wide.paste(im, (128, 128))
    wide.resize((512, 512), Image.LANCZOS).save(ROOT / 'assets/icons/icon-maskable.png')
    share = Image.open(src).convert('RGB').resize((1200, 540), Image.LANCZOS)
    card = Image.new('RGB', (1200, 630), (21, 15, 38))
    card.paste(share, (0, 0))
    card.paste(share.crop((0, 450, 1200, 540)), (0, 540))
    k = 7
    hero = sheet.crop((x, y, x + w, y + h)).resize((w * k, h * k), 0)
    card.paste(hero, (190, 600 - hero.height), hero)
    card.save(ROOT / 'assets/icons/share.jpg', quality=86)
    print('icons done')


icon()
