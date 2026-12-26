"""Paints the plants, rocks, crystals, banners, particles and item pictures.

Run:  python3 tools/build_props.py <duelyst clone>
Some big stones, pillars and crystals are cut out of Duelyst's painted scenes
(CC0) and turned into pixel art. Everything else is painted here from scratch.
"""
import json
import math
import random
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
sys.path.insert(0, str(Path(__file__).parent))
from paint import Pic, mix, shade, pick, ramp, rgb, fractal

SRC = Path(sys.argv[1]) / 'app/resources'
OUT = Path(__file__).resolve().parent.parent / 'assets/art'
PROPS = {}

RED = ['#2b1233', '#451a41', '#632549', '#873353', '#b0485d', '#d97066', '#ffb184']
BARK = ['#1a1636', '#2b2350', '#433463', '#6a4f72', '#a57d7c', '#e8bf94']
SLATE = ['#232a5c', '#36407a', '#515b98', '#7a7fb4', '#b3a9c6', '#f0d2b0']
TEAL = ['#0f4a63', '#1f8296', '#37bfc4', '#7ff4ea', '#e6fffb']
WOOD = ['#3b2238', '#53303f', '#704447', '#8f5e50', '#b07d5f', '#cfa277']
STEEL = ['#232a45', '#323c5c', '#465274', '#5e6c8d', '#7f8ea9', '#a9b6c6']
INK = '#160f26'


def prop(name, pic, ax=0.5, ay=1.0):
    """ax, ay: the point that touches the ground, as a share of the picture."""
    img = pic.image() if isinstance(pic, Pic) else pic
    box = img.getbbox()
    cut = img.crop(box)
    PROPS[name] = (cut, round(img.width * ax) - box[0], round(img.height * ay) - box[1])


# ------------------------------------------------------------------ cut-outs from the paintings
def cutout(name, file, pts, height, colors=22, ax=0.5, warm=1.0, sat=1.1, con=1.12, flip=False):
    im = Image.open(SRC / file).convert('RGBA')
    x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
    x1, y1 = max(p[0] for p in pts), max(p[1] for p in pts)
    mask = Image.new('L', (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(mask).polygon([(x - x0, y - y0) for x, y in pts], fill=255)
    im = im.crop((x0, y0, x1, y1))
    a = np.minimum(np.array(mask), np.array(im.getchannel('A')))
    im.putalpha(Image.fromarray(a))
    pixelate(name, im, height, colors, ax, sat, con, flip)


def pixelate(name, im, height, colors=22, ax=0.5, sat=1.1, con=1.12, flip=False, outline=INK):
    w = max(1, round(im.width * height / im.height))
    pre = np.array(im).astype(np.float32)
    pre[:, :, :3] *= pre[:, :, 3:] / 255
    small = np.stack([np.array(Image.fromarray(pre[:, :, i]).resize((w, height), Image.BOX)) for i in range(4)], 2)
    al = small[:, :, 3]
    rgbs = np.clip(small[:, :, :3] / np.maximum(al[:, :, None], 1) * 255, 0, 255).astype(np.uint8)
    img = Image.fromarray(rgbs, 'RGB')
    img = ImageEnhance.Color(img).enhance(sat)
    img = ImageEnhance.Contrast(img).enhance(con)
    img = img.quantize(colors, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    p = Pic(w + 2, height + 2)
    solid = al > 128
    p.a[1:-1, 1:-1][solid, :3] = np.array(img)[solid]
    p.a[1:-1, 1:-1][solid, 3] = 255
    if outline:
        p.outline(outline)
    if flip:
        p.a = p.a[:, ::-1].copy()
    prop(name, p, ax)


C18 = 'codex/chapter18_background@2x.jpg'
cutout('stoneA', C18, [(427, 558), (462, 555), (497, 574), (512, 592), (525, 620), (532, 640), (540, 655), (555, 700),
                       (558, 717), (592, 747), (620, 790), (627, 828), (640, 830), (655, 875), (668, 920), (680, 948),
                       (640, 952), (590, 940), (560, 905), (420, 895), (395, 870), (383, 830), (385, 800), (397, 782),
                       (395, 745), (394, 690), (391, 668), (402, 650), (402, 630), (409, 580), (415, 567)], 104)
cutout('stoneB', C18, [(1935, 870), (1950, 866), (1962, 862), (1975, 868), (1993, 885), (2000, 910), (2010, 940),
                       (2010, 1050), (2010, 1108), (1950, 1112), (1862, 1092), (1865, 1075), (1900, 1045), (1905, 980),
                       (1905, 955), (1912, 925), (1928, 885)], 66)
cutout('stoneC', C18, [(2290, 577), (2350, 575), (2385, 590), (2420, 640), (2440, 700), (2445, 745), (2455, 770),
                       (2465, 850), (2467, 940), (2475, 985), (2505, 1010), (2513, 1055), (2522, 1100), (2060, 1100),
                       (2040, 1080), (2050, 1030), (2060, 1008), (2080, 995), (2100, 955), (2140, 965), (2160, 940),
                       (2175, 890), (2195, 860), (2192, 830), (2192, 780), (2205, 755), (2220, 700), (2245, 640),
                       (2265, 605)], 142, 26)
BM7 = 'maps/battlemap7_middleground@2x.png'
double = lambda pts: [(x * 2, y * 2) for x, y in pts]
cutout('slab', BM7, double([(318, 0), (406, 28), (408, 60), (372, 151), (298, 102), (318, 40)]), 58, 20)
cutout('slab2', BM7, double([(1870, 374), (1886, 500), (1802, 596), (1770, 482)]), 70, 20)
cutout('tabletbig', BM7, double([(1690, 0), (1800, 0), (1866, 0), (1748, 398), (1700, 407), (1645, 300), (1652, 220)]), 104, 24, 0.35)
ABY = 'maps/abyssian/midground@2x.png'
cutout('redcrystal1', ABY, double([(124, 243), (150, 270), (172, 312), (200, 345), (232, 378), (238, 455), (190, 460),
                                   (145, 440), (120, 385), (118, 320)]), 52, 16, 0.55, con=1.05)
cutout('redcrystal2', ABY, double([(299, 469), (318, 480), (345, 494), (380, 500), (406, 518), (385, 540), (318, 554), (303, 520)]), 20, 12, con=1.05)
cutout('redcrystal3', ABY, double([(395, 890), (437, 884), (470, 915), (528, 933), (524, 960), (490, 980), (452, 1017), (440, 985),
                                   (405, 998), (395, 950)]), 40, 14, con=1.05)

for name, file, h in (('pillar1', 'scenes/load/scene_load_pillar_left_006.png', 96),
                      ('pillar2', 'scenes/load/scene_load_pillar_left_007.png', 120),
                      ('pillar3', 'scenes/load/scene_load_pillar_right_005.png', 88)):
    im = Image.open(SRC / file).convert('RGBA')
    im = im.crop(im.getbbox())
    # lift the darkest painting so it reads on a phone, and lean it toward the world's violet
    a = np.array(im).astype(np.float32)
    lum = a[:, :, :3].mean(2, keepdims=True)
    tint = np.array([[mix('#2a2a58', '#e8c4b4', v / 255) for v in range(256)]], np.float32)[0]
    a[:, :, :3] = a[:, :, :3] * 0.45 + tint[np.clip(lum[:, :, 0] * 1.5, 0, 255).astype(int)] * 0.62
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
    pixelate(name, im, h, 18, 0.5, 1.1, 1.15)


# ------------------------------------------------------------------ trees
def trunk(p, rnd, x, y, ang, length, thick, ends, depth=0):
    steps = int(length)
    for i in range(steps):
        t = i / steps
        w = max(1, thick * (1 - t * 0.45))
        for k in range(int(math.ceil(w))):
            u = k / max(1, w)
            c = pick(BARK[1:], 0.1 + u * 0.75 + rnd.uniform(-0.08, 0.08))
            p.set(x - w / 2 + k, y, c)
            if abs(math.cos(ang)) > 0.5:
                p.set(x - w / 2 + k, y + 1, shade(c, 0.8))
        x += math.cos(ang)
        y += math.sin(ang)
        ang += rnd.uniform(-0.07, 0.07)
    if depth >= 3 or thick < 1.6:
        ends.append((x, y))
        return
    n = 2 if depth else rnd.choice([2, 3])
    for k in range(n):
        side = (k - (n - 1) / 2) * rnd.uniform(0.7, 1.05)
        trunk(p, rnd, x, y, ang + side + rnd.uniform(-0.15, 0.15), length * rnd.uniform(0.55, 0.75), thick * 0.62, ends, depth + 1)
    if depth:
        ends.append((x, y))


LEAF = [[(0, 0), (1, 0), (0, 1)], [(0, 0), (1, -1), (1, 0), (2, -1)], [(0, 0), (0, 1), (1, 1)], [(0, 0), (1, 0), (1, 1), (2, 1)],
        [(0, 0), (-1, 1), (0, 1)], [(0, 0), (1, 0), (2, 0)]]


def foliage(p, rnd, clusters, colors, density=1.0):
    leaves = []
    for cx, cy, rx, ry in clusters:
        for _ in range(int(rx * ry * 1.15 * density)):
            a, d = rnd.uniform(0, 6.283), math.sqrt(rnd.random())
            dx, dy = math.cos(a) * d, math.sin(a) * d
            light = 0.42 + dx * 0.22 - dy * 0.34 + rnd.uniform(-0.14, 0.14)
            leaves.append((light - d * 0.08, cx + dx * rx, cy + dy * ry, light, dx))
    leaves.sort(key=lambda l: l[0])
    for _, x, y, light, dx in leaves:
        shape = rnd.choice(LEAF)
        c = pick(colors, max(0, min(0.99, light)))
        for i, (ox, oy) in enumerate(shape):
            p.set(x + (ox if dx > 0 else -ox), y + oy, c if i else shade(c, 1.12))


def tree(name, seed, w=104, h=124, size=1.0, colors=RED, thick=8, bare=False):
    rnd = random.Random(seed)
    p = Pic(w, h)
    ends = []
    trunk(p, rnd, w * 0.5, h - 2, -math.pi / 2 + rnd.uniform(-0.18, 0.18), h * 0.3, thick, ends)
    for k in (-1, 1):
        for i in range(6):
            p.set(w * 0.5 + k * (thick / 2 + i * 0.8), h - 2 - max(0, 3 - i), BARK[2 if k < 0 else 4])
    if not bare:
        clusters = []
        for x, y in ends:
            clusters.append((x, y - 2, rnd.uniform(10, 15) * size, rnd.uniform(8, 12) * size))
        foliage(p, rnd, clusters, colors)
    p.outline('#1d0f2b')
    prop(name, p)


tree('tree1', 11, 130, 124)
tree('tree2', 24, 140, 132, 1.1, thick=9)
tree('tree3', 5, 150, 116, 0.95)
tree('tree4', 31, 120, 100, 0.9, ['#241a4d', '#3a2a76', '#5a3fa0', '#8558c6', '#b98be6', '#e6c6ff'])
tree('deadtree1', 8, 120, 104, bare=True)
tree('deadtree2', 19, 110, 92, bare=True, thick=6)


def bush(name, seed, w, h, colors=RED):
    rnd = random.Random(seed)
    p = Pic(w, h)
    clusters = [(w * rnd.uniform(0.28, 0.72), h * rnd.uniform(0.5, 0.68), w * rnd.uniform(0.2, 0.28), h * rnd.uniform(0.25, 0.34)) for _ in range(5)]
    foliage(p, rnd, clusters, colors, 1.5)
    # a ragged foot, so it grows out of the ground instead of sitting on it
    for i in range(int(w * 0.62)):
        x = w * 0.19 + i
        edge = 1 - abs(i / (w * 0.62) - 0.5) * 2
        low = int(3 * (1 - edge)) + rnd.randint(0, 2)
        for k in range(low, 7):
            p.set(x, h - 2 - k, pick(colors, 0.08 + k * 0.05 + rnd.uniform(-0.05, 0.1)))
    p.outline('#1d0f2b')
    prop(name, p)


bush('bush1', 1, 38, 30)
bush('bush2', 2, 50, 36)
bush('bush3', 3, 30, 24)
bush('bush4', 4, 40, 30, ['#241a4d', '#3a2a76', '#5a3fa0', '#8558c6', '#b98be6', '#e6c6ff'])


def tuft(name, seed, n, w, h, colors, tip=None, outline=False):
    rnd = random.Random(seed)
    p = Pic(w, h)
    for i in range(n):
        x = w * (0.3 + 0.4 * (i + rnd.random()) / n)
        lean = (x / w - 0.5) * 2.2 + rnd.uniform(-0.3, 0.3)
        tall = h * rnd.uniform(0.55, 0.95)
        for k in range(int(tall)):
            t = k / tall
            c = pick(colors, 0.12 + t * 0.8)
            p.set(x + lean * k * (0.3 + t * 0.5), h - 1 - k, c)
        if tip and rnd.random() < 0.75:
            tx, ty = x + lean * tall * 0.8, h - 1 - tall
            for ox, oy in ((0, 0), (1, 0), (0, 1), (1, 1), (0, -1)):
                p.set(tx + ox, ty + oy, tip if oy < 1 else shade(tip, 0.7))
    if outline:
        p.outline('#1d0f2b')
    prop(name, p)


tuft('tuft1', 1, 9, 18, 13, RED[1:])
tuft('tuft2', 2, 13, 24, 16, RED[1:])
tuft('tuft3', 3, 7, 14, 10, RED[2:])
tuft('tuft4', 4, 11, 20, 18, ['#4a3a63', '#7f6a90', '#c2a8b6', '#efdccc'])
tuft('reeds1', 5, 12, 24, 34, ['#1f2a55', '#35507a', '#5f86a0', '#a9c2b4', '#f0dcb0'], '#8f4a4a')
tuft('reeds2', 6, 8, 18, 28, ['#1f2a55', '#35507a', '#5f86a0', '#a9c2b4', '#f0dcb0'], '#8f4a4a')
tuft('glowlily1', 7, 6, 20, 22, ['#1b2a5c', '#2a5a80', '#3f9aa0', '#7ff4ea'], '#d8fff8')
tuft('glowlily2', 8, 10, 28, 26, ['#1b2a5c', '#2a5a80', '#3f9aa0', '#7ff4ea'], '#d8fff8')
tuft('flower1', 9, 6, 16, 14, RED[1:4], '#ffe1b8')


# ------------------------------------------------------------------ rocks, crystals, bones
def rock(name, seed, w, h):
    rnd = random.Random(seed)
    p = Pic(w + 2, h + 2)
    pts = []
    n = 9
    for i in range(n):
        a = math.pi + i / (n - 1) * math.pi
        k = rnd.uniform(0.8, 1.0)
        pts.append((w / 2 + 1 + math.cos(a) * w * 0.5 * k, h + math.sin(a) * h * 0.98 * k))
    f = fractal(w + 2, h + 2, seed, (8, 4, 2))
    ridge = w * rnd.uniform(0.5, 0.66)

    def color(x, y):
        side = 0.72 if x > ridge + (y - h * 0.4) * 0.35 else 0.3
        t = side + (h * 0.45 - y) / h * 0.4 + (f[y, x] - 0.5) * 0.35
        return pick(SLATE, max(0, min(0.99, t)))
    p.poly(pts, color)
    p.outline('#17173a')
    prop(name, p)


rock('rock1', 1, 26, 18)
rock('rock2', 2, 38, 27)
rock('rock3', 3, 18, 12)
rock('rock4', 4, 54, 40)


def crystal(name, seed, w, h, n, colors=TEAL):
    rnd = random.Random(seed)
    p = Pic(w, h)
    shafts = []
    for i in range(n):
        x = w * (0.5 + (i / max(1, n - 1) - 0.5) * 0.62) if n > 1 else w / 2
        lean = (x / w - 0.5) * 1.3 + rnd.uniform(-0.12, 0.12)
        tall = h * (0.92 - abs(x / w - 0.5) * 1.05) * rnd.uniform(0.82, 1.0)
        shafts.append((x, lean, tall, rnd.uniform(3, 5.4) * (h / 44) ** 0.5))
    shafts.sort(key=lambda s: -s[2])
    for x, lean, tall, r in shafts:
        for k in range(int(tall)):
            t = k / tall
            q = r * (1 if t < 0.72 else (1 - t) / 0.28)
            cx = x + lean * k * 0.55
            for i in range(int(-q - 1), int(q + 2)):
                if abs(i) > q:
                    continue
                u = i / max(1, q)
                v = 0.22 if u < -0.25 else (0.55 if u < 0.35 else 0.82)
                v += t * 0.16 - (0.18 if t < 0.12 else 0)
                p.set(cx + i, h - 1 - k, pick(colors, max(0, min(0.99, v))))
            p.set(cx + q * 0.36, h - 1 - k, colors[-1])
    p.outline('#0b2440' if colors is TEAL else '#1d0f2b')
    prop(name, p)


crystal('crystal1', 1, 28, 34, 3)
crystal('crystal2', 2, 46, 52, 5)
crystal('crystal3', 3, 16, 16, 2)
crystal('crystalbig', 4, 74, 92, 7)
crystal('lampcrystal', 9, 40, 76, 3, ['#2c4a74', '#4f7f9c', '#8fb6ba', '#d0e4d8', '#fffbe8'])
crystal('core', 12, 22, 30, 3, ['#8d5f3a', '#d8a04a', '#ffd27a', '#fff0b8', '#fffdf0'])


def bones():
    p = Pic(44, 20)
    c = ['#6f5f86', '#b09cb0', '#e2d2c4', '#fbf0dc']
    for i in range(6):
        x = 7 + i * 5
        for k in range(11 - abs(i - 2)):
            a = k / 11
            p.set(x + math.sin(a * 2.4) * 5, 17 - k * 1.2, pick(c, 0.35 + a * 0.6))
            p.set(x + 1 + math.sin(a * 2.4) * 5, 17 - k * 1.2, pick(c, 0.6 + a * 0.4))
    for x in range(3, 38):
        p.set(x, 17, c[2])
        p.set(x, 18, c[1])
    p.ball(38, 14, 5, 4.5, c)
    p.set(39, 14, INK)
    p.set(40, 14, INK)
    p.outline(INK)
    prop('bones', p)


bones()


# ------------------------------------------------------------------ made things that stay flat pictures
def banner(name, cloth, trim, emblem, w=20, h=58):
    p = Pic(w + 6, h)
    p.rect(2, 0, 2, h, WOOD[3])
    p.rect(3, 0, 1, h, WOOD[5])
    p.rect(1, 2, w + 4, 2, WOOD[4])
    for y in range(34):
        wave = math.sin(y * 0.28) * 0.9
        for x in range(w):
            if y > 28 and abs(x - w / 2) < (y - 28) * 1.4:
                continue
            c = shade(cloth, 1 + 0.12 * math.sin(x * 0.7 + y * 0.18))
            if x in (0, w - 1) or y in (0, 33):
                c = rgb(trim)
            p.set(4 + x + wave * (y / 34), 4 + y, c)
    emblem(p, 4 + w // 2, 18)
    p.outline(INK)
    prop(name, p, 0.14)


def sun_mark(p, x, y):
    for i in range(8):
        a = i / 8 * 6.283
        p.line(x + math.cos(a) * 5, y + math.sin(a) * 5, x + math.cos(a) * 8, y + math.sin(a) * 8, '#fff0b8')
    p.ball(x, y, 4, 4, ['#d8a04a', '#ffd27a', '#fff6d8'])


def saw_mark(p, x, y):
    for i in range(10):
        a = i / 10 * 6.283
        p.disc(x + math.cos(a) * 6, y + math.sin(a) * 6, 1.6, 1.6, '#d8c49b')
    p.disc(x, y, 5.5, 5.5, '#d8c49b')
    p.disc(x, y, 2.4, 2.4, '#4a2536')


def lamp_mark(p, x, y):
    for k in range(11):
        w = 3 - abs(k - 4) * 0.45
        p.rect(x - w, y - 5 + k, max(1, w * 2), 1, '#fff6d8' if k < 6 else '#ffd27a')
    p.rect(x - 4, y + 6, 8, 2, '#ffd27a')


def lotus_mark(p, x, y):
    for k in (-1, 0, 1):
        for i in range(7):
            w = 2 - abs(i - 3) * 0.6
            p.rect(x + k * (3 + i * 0.3) - w / 2, y + 3 - i, max(1, w), 1, '#ffd27a')
    p.rect(x - 6, y + 5, 12, 1, '#ffd27a')


banner('bannerorder', '#e9dfc9', '#d8a04a', sun_mark)
banner('bannerrust', '#6d3040', '#a5583f', saw_mark)
banner('bannertown', '#35507a', '#ffd27a', lamp_mark)
banner('bannerhand', '#a52a45', '#ffd27a', lotus_mark)


def signpost():
    p = Pic(40, 50)
    p.rect(18, 6, 4, 44, WOOD[3])
    p.rect(20, 6, 2, 44, WOOD[4])
    for y, s, w in ((9, 1, 20), (19, -1, 19), (29, 1, 16)):
        x = 20 if s > 0 else 20 - w
        p.bevel(x, y, w, 7, WOOD[4], 1.2, 0.55)
        for i in range(4):
            p.rect((x + w + i) if s > 0 else (x - 1 - i), y + i, 1, 7 - i * 2, WOOD[4])
        for i in range(3, w - 3, 4):
            p.rect(x + i, y + 3, 2, 1, WOOD[0])
    p.outline(INK)
    prop('signpost', p)


signpost()


def campfire():
    p = Pic(34, 16)
    for i in range(9):
        a = i / 9 * 6.283
        p.ball(17 + math.cos(a) * 13, 10 + math.sin(a) * 4.5, 3, 2.4, SLATE[:5])
    p.line(9, 11, 25, 7, WOOD[2])
    p.line(9, 12, 25, 8, WOOD[4])
    p.line(9, 7, 25, 11, WOOD[1])
    p.line(9, 8, 25, 12, WOOD[3])
    p.outline(INK)
    prop('campfire', p)


campfire()


def sack():
    p = Pic(24, 24)
    p.ball(12, 15, 10, 9, ['#5a4350', '#7f6460', '#a88a74', '#cfb48e'])
    p.ball(12, 6, 4, 3.4, ['#5a4350', '#7f6460', '#a88a74', '#cfb48e'])
    p.rect(8, 8, 8, 2, '#c2464f')
    p.outline(INK)
    prop('sack', p)


sack()


# ------------------------------------------------------------------ pots, and what's left of things
CLAY = ['#3b1f2c', '#7a4238', '#b0684a', '#dd9a64', '#f6cf9a']
GLAZE = ['#1b2150', '#2f4a92', '#4a7fc2', '#93c6e8', '#eafbff']
LACQUER = ['#2c0f1e', '#66182b', '#a22a36', '#d8564a', '#ffb18a']


def pot(name, h, sides, colors, marks):
    """Something off a potter's wheel. sides: half its width from the lip down to the foot."""
    p = Pic(40, h + 4)
    for y in range(h):
        k = y / (h - 1) * (len(sides) - 1)
        i = min(int(k), len(sides) - 2)
        w = sides[i] + (sides[i + 1] - sides[i]) * (k - i)
        for x in range(int(round(-w)), int(round(w)) + 1):
            t = x / (w + 0.5)
            lit = 0.52 + t * 0.34 - (t * t) * 0.18 + (0.12 if y < h * 0.4 else -0.04 * (y / h))
            p.set(20 + x, 2 + y, pick(colors, max(0, min(0.99, lit))))
        band = marks(y / h)
        if band:
            for x in range(int(round(-w)), int(round(w)) + 1):
                c = band(x, w)
                if c:
                    p.set(20 + x, 2 + y, shade(c, 0.72 + 0.4 * (x / (w + 0.5) + 1) / 2))
    # you can see into it
    lip = sides[0]
    p.disc(20.5, 3.2, lip, 1.7, shade(colors[0], 0.7))
    for x in range(int(round(-lip)), int(round(lip)) + 1):
        p.set(20 + x, 5, colors[3])
    p.outline(INK)
    prop(name, p)


pot('pot1', 19, [5, 4.4, 7, 9, 9.6, 9, 7.4, 5.6], CLAY,
    lambda v: (lambda x, w: '#5a2c30' if (x + 40) % 4 < 2 else None) if 0.42 < v < 0.5 else (lambda x, w: '#5a2c30') if 0.56 < v < 0.6 else None)
pot('pot2', 24, [4.4, 3.6, 4, 7.4, 9.4, 9.6, 8.2, 6, 5], GLAZE,
    lambda v: (lambda x, w: '#eafbff' if (abs(x) + int(v * 24)) % 6 < 2 else None) if 0.4 < v < 0.66 else (lambda x, w: '#eafbff') if 0.72 < v < 0.76 else None)
pot('pot3', 33, [6.4, 5, 5.4, 8.6, 10.8, 11.4, 10.4, 8, 6, 5.6, 7], LACQUER,
    lambda v: (lambda x, w: '#ffd27a') if 0.13 < v < 0.17 or 0.83 < v < 0.87 else (lambda x, w: '#ffd27a' if abs(abs(x) - 5) + abs(v * 33 - 15) < 4.4 else None) if 0.3 < v < 0.62 else None)


def junk(name, seed, w, h):
    rnd = random.Random(seed)
    p = Pic(w, h)
    for _ in range(26):
        d = rnd.random()
        x = w / 2 + rnd.uniform(-1, 1) * w * 0.38 * (1 - d * 0.6)
        y = h - 5 - d * h * 0.62
        c = rnd.choice(['#7a5458', '#8d6a55', '#5e6179', '#7f8ea9', '#a5583f', '#c9a24a', '#46527a'])
        if rnd.random() < 0.6:
            p.bevel(int(x - 4), int(y - 2), rnd.randint(5, 11), rnd.randint(4, 7), c, 1.3, 0.55)
        else:
            q = rnd.uniform(2.5, 4.5)
            p.ball(x, y, q, q, [shade(c, 0.5), shade(c, 0.8), c, shade(c, 1.4)])
            p.disc(x, y, q * 0.4, q * 0.4, INK)
    p.outline(INK)
    prop(name, p)


junk('junk1', 2, 42, 26)
junk('junk2', 7, 54, 34)


def statue():
    """A blindfolded judge holding scales."""
    c = ['#101735', '#26325f', '#4a5d92', '#8a9bc4', '#d6dcec']
    p = Pic(60, 100)
    p.bevel(12, 84, 36, 14, '#354577', 1.3, 0.5)
    p.bevel(16, 78, 28, 6, '#4a5d92', 1.3, 0.55)
    for y in range(30, 79):
        w = 8 + (y - 30) * 0.13
        for x in range(int(-w), int(w) + 1):
            fold = 0.5 + 0.5 * math.sin(x * 1.1 + math.sin(y * 0.08) * 2)
            p.set(30 + x, y, pick(c, max(0, min(0.99, 0.25 + (x / w) * 0.28 + fold * 0.26))))
    p.ball(30, 21, 6, 8, c[1:])
    p.rect(24, 19, 13, 3, '#c9a24a')
    p.rect(27, 10, 7, 4, '#c9a24a')
    for i in range(5):
        p.rect(25 + i * 2.6, 6 + abs(i - 2), 1, 5, '#ffd27a')
    for i in range(19):
        p.rect(36 + i * 0.75, 36 - i * 0.5, 4, 4, pick(c, 0.55 + i * 0.015))
        p.rect(21 - i * 0.55, 38 + i * 0.9, 4, 4, pick(c, 0.35))
    p.line(51, 26, 51, 44, '#ffd27a')
    p.line(42, 30, 59, 30, '#ffd27a')
    for x in (43, 58):
        p.line(x, 30, x - 2, 42, '#a88d4c')
        p.line(x, 30, x + 1, 42, '#a88d4c')
        p.rect(x - 4, 42, 7, 2, '#ffd27a')
    p.outline(INK)
    prop('statue', p)


statue()


def column(name, h, broken):
    rnd = random.Random(h)
    c = ['#1a2349', '#354577', '#5a6ea4', '#8fa0cc', '#d6dcec']
    p = Pic(30, h)
    p.bevel(2, h - 8, 26, 8, '#4a5d92', 1.3, 0.5)
    top = rnd.randint(4, 9) if broken else 0
    for x in range(20):
        cut = top + (int(5 * math.sin(x * 0.9)) + rnd.randint(-1, 1) if broken else 0)
        for y in range(max(0, cut), h - 8):
            flute = 0.12 if x % 4 == 0 else 0
            p.set(5 + x, y, pick(c, max(0, min(0.99, 0.12 + x / 20 * 0.78 - flute))))
    if not broken:
        p.bevel(1, 0, 28, 7, '#c9a24a', 1.3, 0.5)
    p.outline(INK)
    prop(name, p)


column('column', 92, False)
column('columnbroken', 46, True)
column('columnstub', 24, True)


def lantern():
    p = Pic(14, 20)
    p.rect(5, 0, 4, 3, '#a88d4c')
    p.bevel(2, 3, 10, 3, '#c9a24a', 1.3, 0.6)
    for y in range(6, 16):
        for x in range(3, 11):
            p.set(x, y, mix('#fff6cf', '#ff9f4e', abs(x - 6.5) / 5 + (y - 6) / 26))
    p.bevel(2, 16, 10, 3, '#c9a24a', 1.3, 0.6)
    p.outline(INK)
    prop('lantern', p)


lantern()


def target():
    """Straw practice target."""
    p = Pic(34, 56)
    p.rect(15, 34, 4, 22, WOOD[3])
    p.rect(6, 52, 22, 3, WOOD[2])
    straw = ['#7c5b36', '#a88a54', '#d4b878', '#f4e2ae']
    p.ball(17, 27, 11, 14, straw)
    p.ball(17, 9, 7, 7.5, straw)
    p.disc(17, 27, 7, 7, '#c2464f')
    p.disc(17, 27, 4.4, 4.4, '#f4ead2')
    p.disc(17, 27, 2, 2, '#c2464f')
    for y in (15, 40):
        p.rect(9, y, 16, 2, '#704447')
    p.set(14, 8, INK)
    p.set(20, 8, INK)
    p.outline(INK)
    prop('target', p)


target()


def machine_pad():
    """The dormant machine's charging frame."""
    p = Pic(58, 74)
    for x in (4, 48):
        p.bevel(x, 6, 6, 64, '#5e6c8d', 1.3, 0.5)
    p.bevel(4, 2, 50, 7, '#c9a24a', 1.3, 0.5)
    p.bevel(2, 66, 54, 7, '#46527a', 1.3, 0.5)
    for y in range(14, 62, 8):
        p.rect(6, y, 2, 4, '#7ffcf0')
        p.rect(50, y, 2, 4, '#7ffcf0')
    p.outline(INK)
    prop('frame', p)


machine_pad()


# ------------------------------------------------------------------ flat marks on the ground (anchor in the middle)
def flat(name, pic):
    prop(name, pic, 0.5, 0.5)


def scorch():
    p = Pic(48, 40)
    f = fractal(48, 40, 9, (10, 5, 2))
    for y in range(40):
        for x in range(48):
            d = math.hypot((x - 24) / 24, (y - 20) / 20) + (f[y, x] - 0.5) * 0.7
            if d < 0.95:
                p.set(x, y, '#160f26', int(170 * min(1, (0.95 - d) * 2.4)))
    flat('scorch', p)


scorch()


def leaves():
    rnd = random.Random(5)
    p = Pic(44, 34)
    for _ in range(60):
        a, d = rnd.uniform(0, 6.283), math.sqrt(rnd.random())
        c = pick(RED[1:], rnd.random())
        for ox, oy in rnd.choice(LEAF):
            p.set(22 + math.cos(a) * d * 19 + ox, 17 + math.sin(a) * d * 14 + oy, c)
    flat('leaves', p)


leaves()


def soft(name, size, inner='#ffffff', power=1.6):
    p = Pic(size, size)
    for y in range(size):
        for x in range(size):
            d = math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
            if d < 1:
                p.set(x, y, inner, int(255 * (1 - d) ** power))
    prop(name, p.image(), 0.5, 0.5)


soft('glow', 32)
soft('shadow', 32, '#0b0718', 0.8)


def ring(name, size, th):
    p = Pic(size, size)
    r = size / 2 - 1
    for y in range(size):
        for x in range(size):
            d = math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2)
            if r - th < d <= r:
                p.set(x, y, '#ffffff')
    flat(name, p)


ring('ring', 48, 2)
ring('ringthick', 48, 5)


def disc():
    p = Pic(48, 48)
    p.disc(24, 24, 23, 23, '#ffffff')
    flat('disc', p)


disc()


def cone():
    """A 90 degree wedge, pointing right."""
    p = Pic(48, 48)
    for y in range(48):
        for x in range(48):
            dx, dy = x + 0.5 - 1, y + 0.5 - 24
            if math.hypot(dx, dy) < 46 and abs(math.atan2(dy, dx)) < 0.62:
                p.set(x, y, '#ffffff')
    prop('cone', p.image(), 0, 0.5)


cone()


def arrow():
    p = Pic(18, 14)
    p.poly([(0, 0), (18, 0), (9, 13)], '#ffffff')
    flat('arrow', p)


arrow()


def bar():
    p = Pic(16, 4, '#ffffff')
    flat('bar', p)


bar()
for i, shape in enumerate(LEAF[:4]):
    q = Pic(6, 6)
    for x, y in shape:
        q.set(x + 2, y + 2, '#ffffff')
    flat(f'leaf{i}', q)
q = Pic(4, 4)
q.rect(1, 1, 2, 2, '#ffffff')
flat('mote', q)


# what flies when something breaks
def splinters():
    for i, (l, w) in enumerate(((17, 5), (13, 4), (9, 6), (11, 3))):
        p = Pic(22, 12)
        for x in range(l):
            top = (1 if x % 3 == 0 and x > l - 5 else 0) + max(0, x - l + 4 - i % 2)
            for y in range(w - (1 if x < 2 else 0)):
                if y < top:
                    continue
                p.set(2 + x, 3 + y, WOOD[5] if y == top else WOOD[2] if y == w - 1 else WOOD[4 if (x + i) % 5 else 3])
        if i == 2:
            p.rect(4, 5, 2, 2, '#c9c2d6')
        p.outline(INK)
        flat(f'wood{i}', p)


splinters()


def bits(name, shapes, c):
    for i, pts in enumerate(shapes):
        p = Pic(14, 13)
        p.poly(pts, c[2])
        for y in range(13):
            for x in range(14):
                if p.has(x, y):
                    edge = not p.has(x - 1, y) or not p.has(x, y - 1)
                    low = not p.has(x + 1, y) or not p.has(x, y + 1)
                    p.set(x, y, c[0] if edge else c[3] if low else c[1] if x + y < 11 else c[2])
        p.outline(INK)
        flat(f'{name}{i}', p)


# white, so each one takes the color of whatever it came off
PALE = ['#ffffff', '#e4e0ee', '#c3bdd6', '#8f88ad']
bits('shard', [[(2, 3), (9, 2), (11, 7), (6, 10), (3, 8)], [(3, 2), (8, 4), (6, 10)], [(2, 4), (11, 3), (9, 7), (4, 8)]], PALE)
bits('chip', [[(2, 3), (8, 2), (11, 6), (9, 10), (3, 10)], [(3, 4), (7, 3), (9, 6), (7, 9), (4, 8)]], PALE)
bits('glass', [[(5, 1), (9, 6), (6, 11), (3, 6)], [(2, 5), (9, 3), (6, 8)]], ['#ffffff', '#e8fbff', '#bfe6ee', '#8bb9cc'])


def rags():
    for i in range(2):
        p = Pic(16, 13)
        for x in range(12):
            y0 = 2 + round(1.6 * math.sin(x * 0.8 + i * 2))
            for y in range(6 + (x * (3 + i)) % 3):
                fold = math.sin(x * 0.9 + y * 0.35 + i)
                p.set(2 + x, y0 + y, PALE[0] if fold > 0.3 else PALE[1] if fold > -0.4 else PALE[2])
        p.outline(INK)
        flat(f'rag{i}', p)


rags()
q = Pic(20, 12)
for a in range(60):
    t = a / 60 * 6.283
    for d in (0, 1):
        q.set(10 + math.cos(t) * (8.4 - d * 0.7), 6 + math.sin(t) * (4.4 - d * 0.7), STEEL[4] if d == 0 else STEEL[2])
q.outline(INK)
flat('hoop', q)
q = Pic(13, 15)
q.poly([(1, 2), (10, 1), (12, 12), (3, 14)], '#f6e8d6')
for k in range(4):
    q.line(3 + k * 0.3, 4 + k * 2.4, 9 + k * 0.4, 3.4 + k * 2.4, '#a98a9a')
q.outline(INK)
flat('page', q)
q = Pic(14, 9)
for x0, y0, x1, y1 in ((1, 6, 12, 2), (2, 2, 11, 6), (1, 4, 12, 5), (4, 1, 8, 7)):
    q.line(x0, y0, x1, y1, '#e8cf8a' if y0 > 3 else '#bf9c58')
flat('straw', q)
q = Pic(9, 9)
for i in range(9):
    q.set(4, i, '#ffffff')
    q.set(i, 4, '#ffffff')
q.rect(3, 3, 3, 3, '#ffffff')
flat('twinkle', q)
q = Pic(22, 5)
q.rect(2, 1, 18, 3, '#7ffcf0')
q.rect(6, 2, 16, 1, '#ffffff')
flat('bolt', q)
q = Pic(20, 5)
q.rect(0, 2, 16, 1, WOOD[5])
q.rect(15, 1, 4, 3, '#dfe6ee')
q.rect(0, 1, 3, 3, '#c2464f')
flat('arrowshot', q)


# ------------------------------------------------------------------ item pictures, 24 x 24
ITEMS = {}


def item(fn):
    p = Pic(24, 24)
    fn(p)
    p.outline(INK)
    ITEMS[fn.__name__] = p.image()
    return fn


@item
def tonic(p):
    p.rect(9, 2, 6, 3, '#c9a27a')
    p.rect(9, 5, 6, 3, '#bfe0e6')
    p.ball(12, 15, 7, 7, ['#5a1838', '#a23f4c', '#e0615a', '#ffb08a'])
    p.rect(8, 11, 2, 4, '#fff0e0')


@item
def bigtonic(p):
    p.rect(9, 1, 6, 3, '#c9a27a')
    p.rect(8, 4, 8, 3, '#e6d9a8')
    p.bevel(5, 7, 14, 14, '#e0615a', 1.4, 0.6)
    p.rect(10, 9, 4, 10, '#fff6e0')
    p.rect(7, 12, 10, 4, '#fff6e0')


@item
def bomb(p):
    p.ball(11, 14, 7.5, 7.5, ['#160f26', '#2c2f4e', '#46527a', '#8fa0c4'])
    p.rect(13, 4, 4, 4, '#a88d4c')
    p.line(16, 4, 20, 2, '#e6d9a8')
    p.rect(20, 1, 2, 2, '#ff9a56')


@item
def chips(p):
    for x, y in ((7, 14), (14, 16), (11, 9)):
        p.ball(x, y, 5, 4, ['#0f4a63', '#1f8296', '#37bfc4', '#c8fff6'])
        p.rect(x - 1, y - 2, 2, 3, '#e6fffb')


@item
def spring(p):
    for i in range(5):
        p.line(5, 5 + i * 3.4, 18, 7 + i * 3.4, '#cfd8dc' if i % 2 else '#8fa0b4')
        p.line(5, 6 + i * 3.4, 18, 8 + i * 3.4, '#5e6c8d')


@item
def coil(p):
    p.ball(12, 12, 9, 9, ['#5f3a2c', '#a5663c', '#d8934a', '#ffd08a'])
    p.disc(12, 12, 4, 4, INK)
    for i in range(12):
        a = i / 12 * 6.283
        p.set(12 + math.cos(a) * 6.5, 12 + math.sin(a) * 6.5, '#5f3a2c')


@item
def glass(p):
    p.poly([(4, 8), (12, 2), (20, 8), (17, 20), (7, 20)], '#8fd0dc')
    p.poly([(6, 9), (12, 4), (13, 10), (9, 18)], '#d8f6fa')
    p.line(12, 3, 12, 19, '#4f90a4')


@item
def plate(p):
    p.bevel(3, 4, 18, 16, '#7f8ea9', 1.3, 0.55)
    for x, y in ((5, 6), (17, 6), (5, 16), (17, 16)):
        p.rect(x, y, 2, 2, '#323c5c')
    p.line(7, 14, 15, 9, '#a5583f')


@item
def cloth(p):
    p.bevel(3, 6, 18, 13, '#a8485a', 1.2, 0.6)
    p.rect(3, 11, 18, 1, '#6d2449')
    p.rect(6, 6, 2, 13, '#e2c1a0')


@item
def powder(p):
    p.ball(12, 15, 8, 6.5, ['#3b2238', '#704447', '#a97a5e', '#d8b58a'])
    p.rect(9, 5, 6, 4, '#a97a5e')
    p.rect(8, 8, 8, 2, '#c2464f')
    p.rect(10, 14, 4, 3, INK)


@item
def key(p):
    p.ball(7, 8, 5, 5, ['#7c5b36', '#d8b566', '#fff0b8'])
    p.disc(7, 8, 2, 2, INK)
    p.line(10, 11, 20, 20, '#d8b566')
    p.line(11, 11, 20, 19, '#fff0b8')
    p.rect(17, 14, 3, 2, '#d8b566')
    p.rect(14, 17, 2, 3, '#d8b566')


@item
def book(p):
    p.bevel(4, 3, 16, 18, '#7a3f5a', 1.25, 0.55)
    p.rect(18, 5, 2, 15, '#f0e2c8')
    p.rect(7, 7, 8, 6, '#ffd27a')
    p.rect(9, 9, 4, 2, '#7a3f5a')


@item
def letter(p):
    p.bevel(3, 5, 18, 14, '#efe3c4', 1.1, 0.75)
    p.line(3, 6, 12, 13, '#b09a7a')
    p.line(20, 6, 12, 13, '#b09a7a')
    p.ball(12, 13, 3, 3, ['#7f2a48', '#c2464f', '#f08a7a'])


@item
def drum(p):
    """The shelter's record drum."""
    p.ball(12, 12, 9, 9, ['#323c5c', '#5e6c8d', '#a9b6c6', '#e6ecf0'])
    p.disc(12, 12, 6, 6, '#2c2f4e')
    p.disc(12, 12, 2.4, 2.4, '#7ffcf0')
    for i in range(6):
        a = i / 6 * 6.283
        p.set(12 + math.cos(a) * 4.4, 12 + math.sin(a) * 4.4, '#7ffcf0')


@item
def corepic(p):
    p.poly([(12, 1), (18, 8), (16, 20), (12, 23), (8, 20), (6, 8)], '#ffd27a')
    p.poly([(12, 2), (15, 8), (13, 20), (11, 20), (10, 8)], '#fffbe8')
    p.poly([(15, 5), (18, 9), (16, 19), (14, 20)], '#d8934a')


@item
def cell(p):
    p.bevel(6, 4, 12, 17, '#5e6c8d', 1.3, 0.55)
    p.rect(9, 2, 6, 2, '#c9a24a')
    p.rect(9, 7, 6, 11, '#0f4a63')
    p.rect(10, 9, 4, 8, '#7ffcf0')
    p.rect(11, 9, 1, 8, '#ffffff')


@item
def lure(p):
    p.ball(12, 13, 7, 7, ['#5f3a2c', '#a5663c', '#ffd27a', '#fff6cf'])
    p.rect(11, 3, 3, 5, '#c9a24a')
    p.rect(10, 12, 5, 2, INK)
    p.line(3, 6, 5, 8, '#fff0b8')
    p.line(20, 6, 18, 8, '#fff0b8')


@item
def blade(p):
    for i in range(14):
        p.rect(18 - i, 3 + i, 3, 1, '#dfe6ee')
        p.set(20 - i, 3 + i, '#ffffff')
        p.set(18 - i, 3 + i, '#8fa0c4')
    p.line(3, 14, 10, 21, '#c9a24a')
    p.line(4, 14, 10, 20, '#ffd27a')
    p.line(3, 21, 6, 18, '#704447')
    p.line(2, 21, 5, 18, '#a97a5e')


@item
def pistol(p):
    p.bevel(3, 7, 17, 6, '#7f8ea9', 1.35, 0.55)
    p.rect(18, 8, 4, 3, '#c9a24a')
    p.rect(7, 9, 7, 2, '#7ffcf0')
    p.poly([(4, 13), (10, 13), (8, 21), (3, 21)], '#8f5e50')
    p.rect(11, 13, 3, 3, '#5e6c8d')


@item
def coat(p):
    p.poly([(7, 3), (17, 3), (21, 10), (18, 12), (18, 21), (6, 21), (6, 12), (3, 10)], '#2c2f4e')
    p.poly([(10, 3), (14, 3), (13, 21), (11, 21)], '#a23f4c')
    p.line(7, 4, 5, 10, '#5e6c8d')


@item
def helmet(p):
    p.ball(12, 11, 8, 9, ['#8d6c40', '#d8b566', '#fff0b8', '#fffdf0'])
    p.rect(7, 11, 10, 2, INK)
    p.rect(11, 11, 2, 8, INK)
    p.rect(11, 1, 2, 5, '#5b8fd8')


@item
def mask(p):
    p.ball(12, 12, 8, 9, ['#5a1838', '#a52a45', '#d8574f', '#ff9a7a'])
    p.rect(7, 10, 4, 2, '#ffd27a')
    p.rect(13, 10, 4, 2, '#ffd27a')
    p.poly([(4, 6), (8, 1), (9, 5)], '#ffd27a')
    p.poly([(20, 6), (16, 1), (15, 5)], '#ffd27a')
    p.rect(10, 16, 4, 1, INK)


@item
def hood(p):
    p.ball(12, 12, 9, 10, ['#3a2c3c', '#5f5140', '#86704f', '#b59a6c'])
    p.disc(12, 14, 5, 6, INK)
    p.ball(12, 14, 3.4, 4.2, ['#a9b6c6', '#e6ecf0', '#ffffff'])
    p.rect(10, 13, 1, 2, INK)
    p.rect(13, 13, 1, 2, INK)


@item
def boot(p):
    p.poly([(6, 2), (14, 2), (14, 12), (21, 16), (22, 20), (5, 20)], '#6d3a3c')
    p.poly([(8, 4), (12, 4), (12, 13), (18, 17), (8, 17)], '#a5605a')
    p.rect(5, 2, 10, 3, '#d8b566')
    p.rect(4, 20, 19, 2, '#2a1830')
    p.line(1, 8, 4, 8, '#e6fffb')
    p.line(0, 12, 3, 12, '#e6fffb')
    p.line(1, 16, 4, 16, '#e6fffb')


@item
def hazelamp(p):
    p.rect(11, 1, 2, 4, '#a88d4c')
    p.ball(12, 12, 7, 8, ['#a2373c', '#e0633c', '#ffb14a', '#fff0b0'])
    p.rect(8, 4, 8, 2, '#c9a24a')
    p.rect(8, 19, 8, 2, '#c9a24a')
    p.rect(11, 21, 2, 3, '#ffd27a')


@item
def invite(p):
    p.poly([(3, 5), (21, 5), (21, 19), (3, 19)], '#1d1430')
    p.poly([(4, 6), (20, 6), (12, 14)], '#3a2a5a')
    p.ball(12, 13, 4, 4, ['#5a1838', '#a52a45', '#d8574f', '#ff9a7a'])
    p.rect(11, 10, 2, 6, '#ffd27a')


@item
def ledger(p):
    p.poly([(4, 3), (19, 2), (21, 20), (6, 22)], '#5a1838')
    p.poly([(6, 5), (18, 4), (19, 18), (8, 20)], '#8a2742')
    p.rect(5, 5, 2, 16, '#ffd27a')
    p.ball(13, 12, 3, 3, ['#8d5f2a', '#e0a94a', '#ffe9b0'])


@item
def noodles(p):
    p.ball(12, 15, 9, 7, ['#7a1f30', '#b8364a', '#e0776a', '#ffc4a4'])
    p.rect(3, 8, 18, 5, '#f6d8a4')
    for x in (5, 9, 13, 17):
        p.rect(x, 9, 2, 3, '#fff0d0')
    p.line(14, 1, 9, 10, '#a5605a')
    p.line(18, 1, 12, 10, '#a5605a')


@item
def whitemask(p):
    p.ball(12, 12, 8, 9, ['#8a7a94', '#cfc4d2', '#f6eef0', '#ffffff'])
    p.rect(7, 10, 4, 2, INK)
    p.rect(13, 10, 4, 2, INK)
    p.rect(11, 3, 2, 4, '#d8574f')
    p.rect(10, 16, 4, 1, '#d8574f')


@item
def shardlet(p):
    p.poly([(12, 1), (17, 9), (12, 23), (7, 9)], '#37bfc4')
    p.poly([(12, 1), (14, 9), (12, 23), (9, 9)], '#7ff4ea')
    p.poly([(12, 2), (12, 20), (10, 9)], '#e6fffb')


@item
def meat(p):
    p.ball(10, 12, 7, 6, ['#5a1838', '#a23f4c', '#e0776a', '#ffc4a4'])
    p.line(15, 15, 20, 19, '#f0e2c8')
    p.line(15, 16, 20, 20, '#cfb8a4')
    p.rect(19, 18, 3, 3, '#f0e2c8')


@item
def charm(p):
    p.line(6, 2, 12, 9, '#a88d4c')
    p.line(18, 2, 12, 9, '#a88d4c')
    p.ball(12, 14, 6, 6, ['#1b2a5c', '#3f9aa0', '#7ff4ea', '#e6fffb'])
    p.rect(11, 11, 2, 6, INK)


# ------------------------------------------------------------------ perk pictures, straight from Duelyst's spells
PERKS = {
    'redarc': 'f2_etherealblades', 'thirsty': 'f2_killingedge', 'hairtrigger': 'f1_rayoflight', 'coldeye': 'f6_winterswake',
    'steady': 'f5_dinoultimatum', 'softsoles': 'f2_mistwalking', 'nightfall': 'f2_heavens_eclipse', 'silver': 'f2_mirrormeld',
    'haggler': 'f3_scionsthirdwish', 'handy': 'f3_reconstruct', 'packrat': 'f3_autarchsgift', 'medic': 'f1_sundropelixir',
    'tough': 'f1_aegisbarrier', 'pack': 'f6_wailingoverdrive',
    'rise': 'f3_droplift', 'hold': 'f6_flashfreeze', 'come': 'f1_magnetize', 'hush': 'f6_conceilingshroud', 'break': 'f5_tremor',
    'secondwind': 'f3_gonewithwind', 'meteor': 'f5_meteorimpact', 'windborne': 'f1_skyphalanx',
}


def spell_icon(name):
    import plistlib
    import re
    data = plistlib.load(open(SRC / f'icons/icon_{name}.plist', 'rb'))['frames']
    sheet = Image.open(SRC / f'icons/icon_{name}.png').convert('RGBA')
    key = sorted(k for k in data if 'inactive' in k or 'active' not in k)[0]
    x, y, w, h = [int(float(v)) for v in re.findall(r'-?\d+\.?\d*', data[key]['frame'])]
    if data[key].get('rotated'):
        return sheet.crop((x, y, x + h, y + w)).rotate(90, expand=True)
    return sheet.crop((x, y, x + w, y + h))


for short, spell in PERKS.items():
    icon = spell_icon(spell)
    PROPS['pk_' + short] = (icon, icon.width // 2, icon.height)


def rotor(name, wide):
    """Toggle's propeller, seen from the side. Two pictures make it spin."""
    p = Pic(46, 9)
    half = 21 if wide else 9
    for i in range(half):
        t = i / half
        c = pick(['#e6fffb', '#a9b6c6', '#7f8ea9', '#465274'], t * 0.95)
        for s in (-1, 1):
            p.rect(23 + s * (i + 1) - (1 if s < 0 else 0), 3 + (1 if s > 0 else 0), 1, 2, c)
    p.rect(21, 2, 4, 5, '#ffd27a')
    p.rect(22, 6, 2, 3, '#7f8ea9')
    p.outline(INK)
    prop(name, p, 0.5, 1.0)


rotor('rotor1', True)
rotor('rotor2', False)


def splinter():
    """A sliver of the Crown. It hangs in the air and hums."""
    p = Pic(15, 27)
    for y in range(25):
        t = y / 24
        w = 5.4 * (t / 0.36 if t < 0.36 else (1 - t) / 0.64) + 0.6
        for x in range(15):
            d = x - 7
            if abs(d) > w:
                continue
            u = (d + w) / (2 * w)
            c = '#ffffff' if abs(d + w * 0.35) < 0.8 and t < 0.7 else pick(['#e6fffb', '#7ff4ea', '#37bfc4', '#1f8296'], u * 0.98)
            p.set(x, y + 1, c)
    p.outline(INK)
    prop('splinter', p, 0.5, 0.5)


splinter()


# ------------------------------------------------------------------ the Lantern Stair
PINK = ['#5a1f4a', '#8a2f5e', '#c2486f', '#e87a86', '#ffb0a0', '#ffe0c8']
tree('cherry1', 24, 150, 132, 1.1, PINK, 9)
tree('cherry2', 47, 130, 118, 1.0, PINK, 8)
bush('pinkbush', 63, 48, 34, PINK)


def redlantern(name, big):
    p = Pic(30, 40) if big else Pic(20, 28)
    w, h = p.w, p.h
    p.rect(w / 2 - 1, 0, 2, 5, '#a88d4c')
    p.rect(w / 2 - 5, 4, 10, 3, '#c9a24a')
    for y in range(7, h - 9):
        t = (y - 7) / (h - 17)
        half = (w / 2 - 2) * math.sin((0.16 + t * 0.68) * math.pi)
        for x in range(int(-half), int(half) + 1):
            k = abs(x) / half
            c = mix('#fff0b0', '#ff5a3c', min(1, k * 0.9 + abs(t - 0.5) * 0.7))
            if x % 5 == 0:
                c = shade(c, 0.72)
            p.set(w / 2 + x, y, c)
    p.rect(w / 2 - 5, h - 9, 10, 3, '#c9a24a')
    for i in (-2, 0, 2):
        p.rect(w / 2 + i, h - 6, 1, 5, '#ffd27a')
    p.outline(INK)
    prop(name, p)


redlantern('lanternred', True)
redlantern('lanternsmall', False)


def iceblock():
    """A clear block of ice, tall enough for somebody to stand in."""
    rnd = random.Random(6)
    p = Pic(62, 78)
    pts = [(6, 74), (3, 40), (9, 12), (24, 2), (44, 5), (56, 18), (59, 48), (55, 75)]
    p.poly(pts, lambda x, y: mix('#7fb8e6', '#d8f2ff', max(0, min(1, (x - y * 0.35) / 60 + 0.25))))
    for y in range(78):
        for x in range(62):
            if p.a[y, x, 3]:
                p.a[y, x, 3] = 86
    for x0, y0, x1, y1, a in ((14, 16, 10, 66, 210), (17, 14, 13, 60, 150), (46, 12, 52, 60, 190), (24, 4, 40, 8, 230), (30, 60, 44, 72, 150), (20, 40, 28, 58, 120)):
        p.line(x0, y0, x1, y1, '#ffffff', a)
        p.line(x0 + 1, y0, x1 + 1, y1, '#e6f8ff', a // 2)
    for a, b in zip(pts, pts[1:] + pts[:1]):
        p.line(*a, *b, '#e9fbff', 235)
        p.line(a[0] + 1, a[1] + 1, b[0] + 1, b[1] + 1, '#5a92cc', 200)
    for i in range(9):
        x, y = rnd.randrange(6, 54), rnd.randrange(64, 76)
        for k in range(rnd.randint(3, 7)):
            p.set(x + k, y, '#ffffff', 220)
    prop('iceblock', p.image())


iceblock()


def icefloe():
    """A round sheet of ice lying on water, big enough to stand on."""
    rnd = random.Random(17)
    p = Pic(120, 120)
    for y in range(120):
        for x in range(120):
            a = math.atan2(y - 60, x - 60)
            edge = 54 + math.sin(a * 7 + 1) * 2.6 + math.sin(a * 13) * 1.8
            d = math.hypot(x - 60, y - 60)
            if d > edge:
                continue
            t = 0.35 + 0.35 * math.sin(x * 0.07 + 1) * math.cos(y * 0.09) + rnd.uniform(-0.06, 0.06)
            c = pick(['#5a92cc', '#7fb8e6', '#a9d8f4', '#d8f2ff'], max(0, min(0.99, t + 0.2)))
            if d > edge - 3:
                c = rgb('#f2fcff')
            p.set(x, y, c)
    for _ in range(9):
        x, y, a = rnd.uniform(30, 90), rnd.uniform(30, 90), rnd.uniform(0, 6.28)
        for _ in range(rnd.randint(14, 34)):
            if math.hypot(x - 60, y - 60) < 50:
                p.set(x, y, '#f2fcff')
            a += rnd.uniform(-0.5, 0.5)
            x += math.cos(a)
            y += math.sin(a)
    prop('icefloe', p, 0.5, 0.5)


icefloe()


def sheetofpaper():
    """One of Seven's letters, on the wing."""
    p = Pic(16, 13)
    p.poly([(1, 3), (13, 1), (15, 9), (3, 12)], '#f6e8d6')
    for k in range(3):
        p.line(4, 4 + k * 2.4, 12, 3 + k * 2.4, '#a98a9a')
    p.outline(INK)
    prop('letterfloat', p, 0.5, 0.5)


sheetofpaper()


def eye():
    """The lens that watches a shelter door."""
    p = Pic(26, 26)
    p.ball(13, 13, 12, 12, ['#232a45', '#465274', '#7f8ea9', '#d6dcec'])
    p.disc(13, 13, 8.5, 8.5, '#1a1230')
    p.ball(13, 13, 6.5, 6.5, ['#7a1230', '#d8323a', '#ff7a5a', '#ffe0b0'])
    p.disc(13, 13, 2.2, 2.2, '#2a0a18')
    for a in range(6):
        t = a / 6 * 6.283
        p.rect(13 + math.cos(t) * 10 - 0.5, 13 + math.sin(t) * 10 - 0.5, 1, 1, '#ffd27a')
    p.outline(INK)
    prop('eye', p, 0.5, 0.5)


eye()


def ear():
    """The brass ear on Seven's door. It hears everything."""
    BRASS = ['#4a2a1e', '#7a4a26', '#b0763a', '#dda95a', '#ffe3a0']
    p = Pic(38, 44)
    p.ball(19, 22, 18, 21, BRASS[:4])
    p.disc(19, 22, 15.5, 18.5, '#3a1f22')
    for a in range(12):
        t = a / 12 * 6.283
        p.rect(19 + math.cos(t) * 16.6 - 0.5, 22 + math.sin(t) * 19.6 - 0.5, 2, 2, BRASS[4])
    for y in range(44):
        for x in range(38):
            big = math.hypot((x - 20) / 10.5, (y - 17) / 12.5)
            lobe = math.hypot(x - 16.5, y - 31.5) / 6.2
            if min(big, lobe) > 1:
                continue
            k = 0.62 - (x - 20) * 0.022 - (y - 19) * 0.018
            inner = math.hypot((x - 18.6) / 7.2, (y - 18.5) / 9)
            canal = math.hypot((x - 16.6) / 3.4, (y - 21.5) / 4.6)
            fold = abs(math.hypot((x - 18.4) / 5.2, (y - 17.5) / 6.6) - 1)
            if canal < 1:
                p.set(x, y, '#1c0e16')
            elif fold < 0.16 and y < 24:
                p.set(x, y, pick(BRASS, min(0.99, k + 0.24)))
            elif inner < 1 and lobe > 1:
                p.set(x, y, pick(BRASS, max(0, k - 0.32)))
            else:
                p.set(x, y, pick(BRASS, min(0.99, max(0, k))))
    p.outline(INK)
    prop('ear', p, 0.5, 0.5)


ear()


# ------------------------------------------------------------------ packing
def main():
    size = 1024
    page = Image.new('RGBA', (size, size))
    names = {}
    todo = [(n, *v) for n, v in PROPS.items()] + [('i_' + n, im, 12, 24) for n, im in ITEMS.items()]
    todo.sort(key=lambda t: (-t[1].height, -t[1].width))
    x = y = 1
    row = 0
    for name, im, ax, ay in todo:
        if x + im.width + 1 > size:
            x, y, row = 1, y + row + 2, 0
        assert y + im.height < size, 'props sheet is full'
        page.paste(im, (x, y))
        names[name] = [x, y, im.width, im.height, -ax, -ay]
        x += im.width + 2
        row = max(row, im.height)
    page.save(OUT / 'props.webp', lossless=True, quality=100, method=6)
    json.dump({'size': size, 'frames': names}, open(OUT / 'props.json', 'w'), separators=(',', ':'))
    print(len(todo), 'props, rows used', y + row, (OUT / 'props.webp').stat().st_size // 1024, 'KB')
    if len(sys.argv) > 2:
        bg = Image.new('RGBA', (size, y + row + 4), (112, 88, 128, 255))
        bg.alpha_composite(page.crop((0, 0, size, y + row + 4)))
        bg.convert('RGB').resize((bg.width * 3 // 2, bg.height * 3 // 2), 0).save(sys.argv[2])


main()
