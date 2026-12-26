"""Paints every ground, wall and furniture texture into assets/art/tiles.webp.

Run:  python3 tools/build_tiles.py
Each tile is 48 x 48 pixels and covers 2 x 2 steps of ground. The order of the
ground tiles matters: a later one grows over the edge of an earlier one.
"""
import json
import math
import random
import sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from paint import Pic, mix, shade, pick, ramp, rgb, noise2, fractal

OUT = Path(__file__).resolve().parent.parent / 'assets/art'
N = 48
TILES = []


def tile(fn):
    TILES.append((fn.__name__, fn))
    return fn


def rnd_for(name):
    return random.Random(name)


def field(name, colors, cells=(24, 12, 6, 3), contrast=1.0):
    """A noisy patch of ground from a dark-to-light list of colors."""
    p = Pic(N, N, colors[0])
    f = fractal(N, N, sum(map(ord, name)), cells)
    f = np.clip((f - 0.5) * contrast + 0.5, 0, 1)
    for y in range(N):
        for x in range(N):
            p.set(x, y, pick(colors, f[y, x]))
    p.wrap = True
    return p


def blades(p, rnd, count, colors, tall=(3, 6), lean=0.25):
    """Tufts of grass, drawn back to front so the near ones overlap."""
    spots = sorted((rnd.randrange(N), rnd.randrange(N)) for _ in range(count))
    spots.sort(key=lambda s: s[1])
    for x, y in spots:
        h = rnd.randint(*tall)
        dx = rnd.uniform(-lean, lean)
        top = rnd.uniform(0.55, 1.0)
        for i in range(h):
            t = i / max(1, h - 1)
            p.set(x + dx * i, y - i, pick(colors, 0.1 + t * top * 0.9))
    return p


def pebbles(p, rnd, count, colors, r=(1, 2.4)):
    for _ in range(count):
        x, y, q = rnd.randrange(N), rnd.randrange(N), rnd.uniform(*r)
        for j in range(-3, 4):
            for i in range(-3, 4):
                d = (i / q) ** 2 + (j / (q * 0.8)) ** 2
                if d <= 1:
                    p.set(x + i, y + j, pick(colors, 0.5 + (i * 0.3 - j * 0.5) / q * 0.5))
                elif d <= 1.9 and j > 0:
                    p.mul(x + i, y + j, 0.72)


def cracks(p, rnd, count, k=0.62, length=(8, 20)):
    for _ in range(count):
        x, y, a = rnd.randrange(N), rnd.randrange(N), rnd.uniform(0, 6.28)
        for _ in range(rnd.randint(*length)):
            p.mul(int(x), int(y), k)
            p.mul(int(x), int(y) + 1, 1.1)
            a += rnd.uniform(-0.6, 0.6)
            x += math.cos(a)
            y += math.sin(a)


def cells(p, rnd, count, colors, edge, seed=1, bevel=True):
    """Irregular stone plates."""
    pts = [(rnd.uniform(0, N), rnd.uniform(0, N), rnd.random()) for _ in range(count)]
    f = fractal(N, N, seed, (6, 3))
    for y in range(N):
        for x in range(N):
            best = []
            for px, py, v in pts:
                dx = min(abs(x - px), N - abs(x - px))
                dy = min(abs(y - py), N - abs(y - py)) * 1.15
                sx = (x - px + N * 1.5) % N - N / 2
                sy = (y - py + N * 1.5) % N - N / 2
                best.append((math.hypot(dx, dy) + (f[y, x] - 0.5) * 2.5, v, sx, sy))
            best.sort(key=lambda b: b[0])
            d = best[1][0] - best[0][0]
            _, v, sx, sy = best[0]
            t = 0.25 + v * 0.45 + (f[y, x] - 0.5) * 0.3
            if bevel:
                t += max(-0.22, min(0.22, (sx * 0.5 - sy) * 0.02))
            if d < 1.1:
                p.set(x, y, edge)
            else:
                p.set(x, y, pick(colors, min(0.99, t + (0.16 if d < 2.3 and sy < 0 else 0))))


def boards(p, rnd, colors, across=True, size=8, dark=0.5):
    """Wooden planks with grain, gaps and nails."""
    for k in range(N // size):
        base = rnd.uniform(0.35, 0.75)
        cut = rnd.randrange(N)
        for i in range(N):
            grain = rnd.uniform(-0.08, 0.08)
            for j in range(size):
                wave = math.sin(i * 0.22 + k * 2.1 + j * 1.4) * 0.09
                t = base + wave + grain + rnd.uniform(-0.05, 0.05)
                if j == 0:
                    t += 0.16
                c = pick(colors, max(0, min(0.99, t)))
                if j == size - 1 or i == cut:
                    c = shade(c, dark)
                x, y = (i, k * size + j) if across else (k * size + j, i)
                p.set(x, y, c)
        for n in (cut + 2, cut - 2):
            for j in (2, size - 3):
                x, y = (n % N, k * size + j) if across else (k * size + j, n % N)
                p.set(x, y, shade(colors[0], 0.55))


def rivets(p, pts, c):
    for x, y in pts:
        p.set(x, y, shade(c, 1.45))
        p.set(x + 1, y, shade(c, 0.9))
        p.set(x, y + 1, shade(c, 0.6))
        p.set(x + 1, y + 1, shade(c, 0.5))


def grime(p, rnd, count, k=0.82, length=(6, 18)):
    """Streaks that run down a wall."""
    for _ in range(count):
        x, y = rnd.randrange(p.w), rnd.randrange(p.h)
        for i in range(rnd.randint(*length)):
            if rnd.random() < 0.85:
                p.mul(x, y + i, k)


# ------------------------------------------------------------------ colors
RED = ['#2c1537', '#41193f', '#581f47', '#73294e', '#923a57', '#b65661', '#dd8a70']
MAUVE = ['#44375f', '#584870', '#6d5c82', '#827093', '#9a87a1', '#b5a2b0']
PALE = ['#62547c', '#77678b', '#8d7c99', '#a592a5', '#bda9ae', '#d8c6b8']
SLATE = ['#2f3769', '#424b82', '#5a639b', '#777fb3', '#9a9cc4', '#c3bad0', '#ead3bd']
STEEL = ['#232a45', '#323c5c', '#465274', '#5e6c8d', '#7f8ea9', '#a9b6c6']
WOOD = ['#3b2238', '#53303f', '#704447', '#8f5e50', '#b07d5f', '#cfa277']
NAVY = ['#101735', '#1a2349', '#26325f', '#354577', '#4a5d92', '#6b80b0']
TEAL = '#7ffcf0'
GOLD = '#ffd27a'


# ------------------------------------------------------------------ outdoor ground (low to high)
@tile
def dark():
    p = field('dark', ['#0d0a1a', '#120e22', '#161129'], contrast=1.2)
    return p


@tile
def mud():
    r = rnd_for('mud')
    p = field('mud', ['#2b2350', '#372c5e', '#46386d', '#574880', '#6d5c92'], contrast=1.3)
    for _ in range(14):
        x, y = r.randrange(N), r.randrange(N)
        for i in range(r.randint(4, 11)):
            p.set(x + i, y, '#8a7cab')
            p.mul(x + i, y + 1, 0.75)
    return p


@tile
def road():
    r = rnd_for('road')
    p = field('road', PALE[1:5], (16, 8, 4, 2), 1.1)
    for _ in range(26):
        x, y = r.randrange(N), r.randrange(N)
        for i in range(r.randint(3, 9)):
            p.mul(x + i, y, 0.86)
            p.mul(x + i, y - 1, 1.1)
    pebbles(p, r, 16, PALE[1:])
    return p


@tile
def dust():
    r = rnd_for('dust')
    p = field('dust', MAUVE[1:5], (24, 12, 6, 3), 1.2)
    p.speckle(r, 160, 0.84, 1.16)
    pebbles(p, r, 11, MAUVE[2:], (0.8, 1.9))
    cracks(p, r, 4, 0.72)
    return p


@tile
def slate():
    r = rnd_for('slate')
    p = field('slate', SLATE)
    cells(p, r, 9, SLATE[1:6], SLATE[0], 5)
    p.speckle(r, 120, 0.88, 1.12)
    return p


@tile
def pave():
    r = rnd_for('pave')
    p = Pic(N, N, NAVY[1])
    p.wrap = True
    for j in range(2):
        for i in range(2):
            c = mix('#5b5f94', '#7b78a8', r.random())
            p.bevel(i * 24, j * 24, 23, 23, c, 1.3, 0.7)
            p.bevel(i * 24 + 4, j * 24 + 4, 15, 15, shade(c, 0.93), 0.8, 1.12)
    p.speckle(r, 260, 0.84, 1.12)
    cracks(p, r, 5, 0.6)
    p.glow(11, 11, 2, 2, TEAL, 0.8)
    p.glow(35, 35, 2, 2, TEAL, 0.35)
    return p


@tile
def ash():
    r = rnd_for('ash')
    p = field('ash', ['#2a2138', '#372b45', '#463751', '#58465f', '#6d5a6f'], (24, 8, 4, 2), 1.2)
    p.speckle(r, 260, 0.75, 1.25)
    pebbles(p, r, 10, ['#221a30', '#3f3249', '#6b586c'])
    for _ in range(5):
        p.set(r.randrange(N), r.randrange(N), '#ff9a56', 160)
    return p


@tile
def moss():
    r = rnd_for('moss')
    p = field('moss', RED[1:4], (24, 12, 6, 3), 1.0)
    blades(p, r, 210, RED[1:5], (3, 6))
    blades(p, r, 34, RED[2:6], (4, 6))
    return p


@tile
def meadow():
    r = rnd_for('meadow')
    p = field('meadow', RED[2:5], (24, 12, 6, 3), 1.0)
    blades(p, r, 220, RED[2:6], (3, 6))
    blades(p, r, 40, RED[3:], (4, 6))
    for _ in range(9):
        x, y = r.randrange(N), r.randrange(N)
        c = r.choice(['#ffe1c4', '#ffd0e0', '#ffc48a'])
        p.set(x, y, c)
        p.set(x + 1, y, shade(c, 0.86))
        p.set(x, y + 1, shade(c, 0.78))
    return p


@tile
def bloom():
    r = rnd_for('bloom')
    pal = ['#241a4d', '#33256a', '#483189', '#6446a8', '#8b66c9', '#bd94e6']
    p = field('bloom', pal[:4], (24, 12, 6, 3), 1.2)
    blades(p, r, 260, pal[1:], (3, 6))
    for _ in range(24):
        x, y = r.randrange(N), r.randrange(N)
        p.glow(x, y, 1, 1, TEAL, 0.95)
        p.glow(x, (y + 1) % N, 1, 1, '#3cc4cc', 0.6)
    return p


@tile
def planks():
    r = rnd_for('planks')
    p = Pic(N, N)
    boards(p, r, WOOD[1:], True, 8)
    return p


@tile
def rust():
    r = rnd_for('rust')
    p = Pic(N, N, '#4b3a48')
    p.wrap = True
    for j in range(2):
        for i in range(2):
            c = r.choice(['#6d5460', '#7c5a58', '#5d5468', '#86634f'])
            p.bevel(i * 24, j * 24, 24, 24, c, 1.18, 0.62)
            rivets(p, [(i * 24 + 3, j * 24 + 3), (i * 24 + 19, j * 24 + 3), (i * 24 + 3, j * 24 + 19), (i * 24 + 19, j * 24 + 19)], c)
    f = fractal(N, N, 77, (12, 6, 3))
    for y in range(N):
        for x in range(N):
            if f[y, x] > 0.62:
                p.set(x, y, mix(p.get(x, y), '#a5583f', 0.55))
    p.speckle(r, 200, 0.82, 1.14)
    return p


# ------------------------------------------------------------------ indoor ground
@tile
def deck():
    r = rnd_for('deck')
    p = Pic(N, N, STEEL[1])
    p.wrap = True
    for j in range(2):
        for i in range(2):
            c = mix(STEEL[2], STEEL[3], r.random() * 0.7)
            p.bevel(i * 24, j * 24, 23, 23, c, 1.18, 0.66)
            rivets(p, [(i * 24 + 2, j * 24 + 2), (i * 24 + 19, j * 24 + 19)], c)
    p.speckle(r, 220, 0.86, 1.1)
    cracks(p, r, 2, 0.75)
    return p


@tile
def grate():
    p = Pic(N, N, '#0c1022')
    p.wrap = True
    for y in range(0, N, 6):
        for x in range(N):
            p.set(x, y, STEEL[3])
            p.set(x, y + 1, STEEL[2])
            p.set(x, y + 2, STEEL[0])
    for x in range(0, N, 12):
        for y in range(N):
            p.set(x, y, STEEL[4])
            p.set(x + 1, y, STEEL[1])
    return p


@tile
def tilefloor():
    r = rnd_for('tilefloor')
    p = Pic(N, N, '#3d4a63')
    p.wrap = True
    for j in range(4):
        for i in range(4):
            c = mix('#8fa3b4', '#a9bcc6', r.random())
            if (i + j) % 2:
                c = mix('#6f8aa0', '#7b97a9', r.random())
            p.bevel(i * 12, j * 12, 11, 11, c, 1.2, 0.82)
    p.speckle(r, 200, 0.82, 1.06)
    cracks(p, r, 4, 0.7)
    return p


@tile
def hazard():
    r = rnd_for('hazard')
    p = Pic(N, N, STEEL[2])
    p.wrap = True
    for y in range(N):
        for x in range(N):
            p.set(x, y, '#d8a13f' if ((x + y) // 8) % 2 else '#2c2740')
    p.speckle(r, 420, 0.7, 1.05)
    return p


@tile
def court():
    r = rnd_for('court')
    p = Pic(N, N, NAVY[0])
    p.wrap = True
    c = mix(NAVY[2], NAVY[3], 0.6)
    p.bevel(0, 0, 47, 47, c, 1.2, 0.6)
    p.speckle(r, 380, 0.88, 1.1)
    cracks(p, r, 3, 0.7)
    for i in range(5):
        p.set(3 + i, 3, '#8d7b4a')
        p.set(3, 3 + i, '#8d7b4a')
        p.set(43 - i, 43, '#8d7b4a')
        p.set(43, 43 - i, '#8d7b4a')
    return p


@tile
def courtgold():
    r = rnd_for('courtgold')
    p = Pic(N, N, NAVY[1])
    p.wrap = True
    p.bevel(0, 0, 47, 47, mix(NAVY[2], NAVY[3], 0.4), 1.2, 0.6)
    g = '#a88d4c'
    for d in (6, 14):
        for i in range(N - d * 2):
            for a, b in ((d + i, d), (d + i, 47 - d), (d, d + i), (47 - d, d + i)):
                p.set(a, b, g)
                p.set(a, b + 1, '#5f5136')
    for i in range(8):
        p.set(6 + i, 6 + i, g)
        p.set(41 - i, 6 + i, g)
        p.set(6 + i, 41 - i, g)
        p.set(41 - i, 41 - i, g)
    p.glow(22, 22, 4, 4, '#a9d6ff', 0.8)
    p.glow(23, 21, 2, 6, '#dff0ff', 0.9)
    p.speckle(r, 260, 0.86, 1.1)
    return p


@tile
def carpet():
    r = rnd_for('carpet')
    p = field('carpet', ['#5a1838', '#6c1f40', '#7f2a48', '#923651'], (6, 3), 0.9)
    for y in range(N):
        for x in (2, 3, 44, 45):
            p.set(x, y, '#c79a4e' if (y // 2) % 2 else '#9a7140')
    for j in range(2):
        for i in range(9):
            w = 4 - abs(i - 4)
            for k in range(-w, w + 1):
                p.set(24 + k, 8 + j * 24 + i, '#b5525a' if abs(k) == w else '#73213f')
    p.speckle(r, 240, 0.85, 1.12)
    return p


@tile
def rubble():
    r = rnd_for('rubble')
    p = field('rubble', ['#1a2045', '#28305b', '#394373', '#4e598b'], (8, 4, 2), 1.3)
    pebbles(p, r, 40, ['#232b55', '#3f4a7d', '#6772a3', '#98a0c4'], (1, 3.2))
    return p


# ------------------------------------------------------------------ rock
@tile
def cliff():
    """Rock face: tall broken facets, lit from the right."""
    r = rnd_for('cliff')
    p = field('cliff', SLATE[1:3], (24, 8, 4), 1.2)
    f = fractal(N, N, 44, (12, 6, 3))
    pts = [(r.uniform(0, N), r.uniform(0, N), r.random()) for _ in range(15)]
    for y in range(N):
        for x in range(N):
            best = []
            for px, py, v in pts:
                sx = (x - px + N * 1.5) % N - N / 2
                sy = (y - py + N * 1.5) % N - N / 2
                lean = sx + sy * 0.28
                best.append((math.hypot(lean * 1.5, sy * 0.62) + (f[y, x] - 0.5) * 5, v, lean, sy))
            best.sort(key=lambda b: b[0])
            d = best[1][0] - best[0][0]
            _, v, sx, sy = best[0]
            t = 0.24 + v * 0.24 + max(-0.2, min(0.24, sx * 0.035)) - sy * 0.004 + (f[y, x] - 0.5) * 0.24
            if d < 1.2:
                t -= 0.26
            elif d < 2.6 and sx > 0:
                t += 0.24
            p.set(x, y, pick(SLATE, max(0.02, min(0.95, t))))
    return p


@tile
def cavewall():
    r = rnd_for('cavewall')
    p = field('cavewall', ['#141a3b', '#1e264f', '#2a3464', '#39457a'], (16, 8, 4), 1.3)
    for _ in range(22):
        x, y, q = r.randrange(N), r.randrange(N), r.uniform(3, 7)
        for j in range(int(-q), int(q)):
            for i in range(int(-q), int(q)):
                if i * i + j * j < q * q:
                    p.set(x + i, y + j, pick(['#161d40', '#222b57', '#323d6e', '#4a578b'], 0.5 + (i * 0.4 - j) / q * 0.4))
    p.speckle(r, 200, 0.8, 1.2)
    return p


# ------------------------------------------------------------------ building walls
@tile
def shelterwall():
    r = rnd_for('shelterwall')
    p = Pic(N, N, STEEL[2])
    c = '#5f7383'
    p.bevel(0, 0, 24, 40, c, 1.2, 0.66)
    p.bevel(24, 0, 24, 40, shade(c, 0.95), 1.2, 0.66)
    p.rect(0, 13, 48, 5, '#c9a24a')
    p.rect(0, 18, 48, 1, '#6e5a3a')
    p.rect(0, 13, 48, 1, '#eccb78')
    p.bevel(0, 40, 48, 8, STEEL[1], 1.2, 0.6)
    rivets(p, [(2, 2), (20, 2), (26, 2), (44, 2), (2, 36), (20, 36), (26, 36), (44, 36)], c)
    grime(p, r, 34, 0.86)
    p.speckle(r, 260, 0.84, 1.08)
    return p


@tile
def shelterpipe():
    r = rnd_for('shelterpipe')
    p = shelterwall()
    for x, c in ((8, '#8a5a4c'), (32, '#4f6f7c')):
        for y in range(N):
            for i, k in enumerate((0.55, 0.85, 1.25, 1.05, 0.8, 0.55)):
                p.set(x + i, y, shade(c, k))
        for y in (10, 34):
            p.rect(x - 1, y, 8, 3, shade(c, 0.75))
            p.rect(x - 1, y, 8, 1, shade(c, 1.3))
    grime(p, r, 10, 0.8)
    return p


@tile
def sheltervent():
    p = shelterwall()
    p.sunk(12, 8, 24, 22, '#1a2036')
    for y in range(10, 29, 4):
        p.rect(14, y, 20, 2, STEEL[3])
        p.rect(14, y + 1, 20, 1, STEEL[1])
    return p


@tile
def courtwall():
    r = rnd_for('courtwall')
    p = Pic(N, N, NAVY[1])
    for j in range(3):
        off = 12 if j % 2 else 0
        for i in range(-1, 3):
            c = mix(NAVY[2], NAVY[3], r.random() * 0.8)
            p.bevel(i * 24 + off, j * 16, 23, 15, c, 1.22, 0.62)
    p.speckle(r, 380, 0.86, 1.12)
    cracks(p, r, 3, 0.65)
    grime(p, r, 14, 0.84)
    return p


@tile
def courtglow():
    p = courtwall()
    g = '#5f5136'
    p.sunk(15, 0, 18, 48, '#0e1430')
    for y in range(N):
        p.set(14, y, '#a88d4c')
        p.set(33, y, '#a88d4c')
        p.set(13, y, g)
        p.set(34, y, g)
    for y in range(3, 45):
        k = 0.6 + 0.4 * math.sin(y * 0.5)
        p.glow(23, y, 2, 1, mix('#5fa8ff', '#e6f6ff', k), 0.55 + 0.4 * k)
    for y in (8, 24, 40):
        for i in range(5):
            p.glow(23 - i, y + i - 2, 1, 1, '#9fd0ff', 0.7)
            p.glow(24 + i, y + i - 2, 1, 1, '#9fd0ff', 0.7)
    return p


@tile
def courtbase():
    r = rnd_for('courtbase')
    p = Pic(N, N, NAVY[1])
    p.bevel(0, 0, 48, 10, '#8d7b4a', 1.35, 0.55)
    p.bevel(0, 10, 48, 26, NAVY[2], 1.2, 0.6)
    for i in range(4):
        p.sunk(3 + i * 12, 14, 8, 18, NAVY[1])
    p.bevel(0, 36, 48, 12, NAVY[3], 1.2, 0.55)
    p.speckle(r, 260, 0.86, 1.1)
    return p


@tile
def scrap():
    r = rnd_for('scrap')
    p = Pic(N, N, '#3a2c3c')
    y = 0
    while y < N:
        h = r.choice([10, 12, 14])
        x = r.randint(-10, 0)
        while x < N:
            w = r.randint(12, 22)
            c = r.choice(['#7a5458', '#8d6a55', '#5e6179', '#69707f', '#94604a', '#4f5a72', '#a98a5e'])
            p.bevel(x, y, w, h, c, 1.22, 0.55)
            for k in range(2, w - 2, 4):
                if c in ('#5e6179', '#69707f', '#4f5a72'):
                    for j in range(1, h - 1):
                        p.mul(x + k, y + j, 0.82)
            rivets(p, [(x + 1, y + 1), (x + w - 3, y + 1), (x + 1, y + h - 3), (x + w - 3, y + h - 3)], c)
            x += w
        y += h
    f = fractal(N, N, 5, (12, 6, 3))
    for yy in range(N):
        for x in range(N):
            if f[yy, x] > 0.66:
                p.set(x, yy, mix(p.get(x, yy), '#a8543a', 0.5))
    grime(p, r, 30, 0.82)
    p.speckle(r, 200, 0.84, 1.12)
    return p


@tile
def plankwall():
    r = rnd_for('plankwall')
    p = Pic(N, N)
    boards(p, r, WOOD, False, 8, 0.45)
    p.bevel(0, 0, 48, 5, WOOD[3], 1.2, 0.5)
    p.bevel(0, 43, 48, 5, WOOD[2], 1.2, 0.5)
    grime(p, r, 16, 0.84)
    return p


@tile
def stonewall():
    r = rnd_for('stonewall')
    p = Pic(N, N, SLATE[0])
    for j in range(4):
        x = -r.randint(0, 9)
        while x < N:
            w = r.randint(11, 18)
            c = pick(SLATE[1:5], r.random())
            p.bevel(x, j * 12, w - 1, 11, c, 1.22, 0.62)
            x += w
    p.speckle(r, 380, 0.84, 1.12)
    grime(p, r, 12, 0.84)
    return p


@tile
def plaster():
    r = rnd_for('plaster')
    p = field('plaster', ['#a08a9b', '#b39ba4', '#c4adaf', '#d6c0b9', '#e6d3c5'], (24, 12, 6), 0.9)
    cracks(p, r, 5, 0.75, (6, 14))
    p.bevel(0, 0, 48, 5, WOOD[2], 1.25, 0.5)
    p.bevel(0, 42, 48, 6, WOOD[1], 1.2, 0.5)
    for x in (0, 44):
        for y in range(5, 42):
            for i, k in enumerate((1.2, 1.0, 0.85, 0.6)):
                p.set(x + i, y, shade(WOOD[2], k))
    grime(p, r, 14, 0.9)
    return p


# ------------------------------------------------------------------ roofs and cloth
@tile
def rooftin():
    r = rnd_for('rooftin')
    p = Pic(N, N)
    base = '#6b7c93'
    for x in range(N):
        k = (0.62, 0.8, 1.0, 1.24, 1.1, 0.86)[x % 6]
        for y in range(N):
            p.set(x, y, shade(base, k))
    f = fractal(N, N, 21, (12, 6, 3))
    for y in range(N):
        for x in range(N):
            if f[y, x] > 0.56:
                p.set(x, y, mix(p.get(x, y), '#a4553c', 0.62))
    for x in range(N):
        p.mul(x, 0, 0.5)
        p.mul(x, 1, 1.25)
        p.mul(x, 24, 0.5)
        p.mul(x, 25, 1.25)
    p.speckle(r, 240, 0.86, 1.1)
    return p


@tile
def rooftile():
    r = rnd_for('rooftile')
    p = Pic(N, N, '#1f3a56')
    cols = ['#2b5c78', '#357089', '#2c5273', '#43839a']
    for j in range(6):
        for i in range(-1, 7):
            x, y = i * 8 + (4 if j % 2 else 0), j * 8
            c = r.choice(cols)
            p.rect(x, y, 7, 7, c)
            p.rect(x, y, 7, 1, shade(c, 1.3))
            p.rect(x, y + 5, 7, 2, shade(c, 0.66))
            p.set(x, y + 6, '#16283f')
            p.set(x + 6, y + 6, '#16283f')
    p.speckle(r, 160, 0.84, 1.14)
    return p


@tile
def awning():
    r = rnd_for('awning')
    p = Pic(N, N)
    for x in range(N):
        c = '#c2464f' if (x // 8) % 2 else '#ecd9bd'
        for y in range(N):
            k = 1.0 + 0.1 * math.sin(x * 0.8) - (0.15 if y > 40 else 0)
            p.set(x, y, shade(c, k))
    p.speckle(r, 160, 0.86, 1.08)
    return p


@tile
def tentorder():
    r = rnd_for('tentorder')
    p = Pic(N, N)
    for x in range(N):
        for y in range(N):
            c = '#efe6d2' if (x // 12) % 2 else '#d9b765'
            p.set(x, y, shade(c, 1.0 + 0.09 * math.sin(x * 0.55 + y * 0.12)))
    for y in range(N):
        for x in range(0, N, 12):
            p.mul(x, y, 0.72)
    p.speckle(r, 120, 0.88, 1.06)
    return p


@tile
def tentrust():
    r = rnd_for('tentrust')
    p = field('tentrust', ['#4a3540', '#5b4148', '#6f5150', '#82645a'], (12, 6), 0.9)
    for _ in range(6):
        x, y, w, h = r.randrange(38), r.randrange(38), r.randint(7, 13), r.randint(6, 11)
        c = r.choice(['#7f4244', '#6b6a55', '#8b7255', '#4c4a63'])
        p.rect(x, y, w, h, c)
        for i in range(0, w, 2):
            p.set(x + i, y, '#d8c49b')
            p.set(x + i, y + h - 1, '#d8c49b')
        for i in range(0, h, 2):
            p.set(x, y + i, '#d8c49b')
            p.set(x + w - 1, y + i, '#d8c49b')
    p.speckle(r, 180, 0.84, 1.1)
    return p


@tile
def tentsilk():
    r = rnd_for('tentsilk')
    p = Pic(N, N)
    for x in range(N):
        for y in range(N):
            c = mix('#8c1f3c', '#c23a4a', 0.5 + 0.5 * math.sin(x * 0.42 + math.sin(y * 0.1)))
            p.set(x, y, c)
    for y in range(4, N, 16):
        for x in range(N):
            p.set(x, y, '#e2b45e')
            p.set(x, y + 1, '#8d5f3a')
    p.speckle(r, 100, 0.88, 1.08)
    return p


# ------------------------------------------------------------------ fallen pieces of the Crown
@tile
def cube():
    r = rnd_for('cube')
    p = Pic(N, N, '#3b3a68')
    p.bevel(0, 0, 48, 48, '#4a4a7c', 1.3, 0.55)
    p.bevel(3, 3, 42, 42, '#403f70', 0.8, 1.15)
    for _ in range(7):
        x, y, w, h = r.randrange(4, 34), r.randrange(4, 34), r.randint(6, 13), r.randint(5, 12)
        p.bevel(x, y, w, h, pick(['#393864', '#45457a', '#54548c'], r.random()), 1.25, 0.6)
    pts = [(6, 34), (16, 34), (22, 28), (22, 12), (30, 6), (41, 6)]
    for (a, b), (c, d) in zip(pts, pts[1:]):
        n = max(abs(c - a), abs(d - b))
        for i in range(n + 1):
            x, y = round(a + (c - a) * i / n), round(b + (d - b) * i / n)
            p.glow(x, y, 1, 1, TEAL, 0.95)
            p.glow(x, y + 1, 1, 1, '#2fa7b5', 0.55)
    p.glow(34, 26, 6, 1, TEAL, 0.8)
    p.glow(34, 30, 9, 1, TEAL, 0.6)
    p.speckle(r, 60, 0.88, 1.1)
    return p


@tile
def cubeplain():
    r = rnd_for('cubeplain')
    p = Pic(N, N, '#3b3a68')
    p.bevel(0, 0, 48, 48, '#4a4a7c', 1.3, 0.55)
    for _ in range(12):
        x, y, w, h = r.randrange(2, 36), r.randrange(2, 36), r.randint(6, 14), r.randint(5, 13)
        p.bevel(x, y, w, h, pick(['#393864', '#45457a', '#54548c', '#605f98'], r.random()), 1.25, 0.6)
    p.speckle(r, 200, 0.86, 1.12)
    cracks(p, r, 3, 0.6)
    return p


# ------------------------------------------------------------------ plain materials
@tile
def metal():
    r = rnd_for('metal')
    p = field('metal', STEEL[1:4], (16, 8, 2), 0.8)
    p.speckle(r, 200, 0.86, 1.14)
    return p


@tile
def metallight():
    r = rnd_for('metallight')
    p = field('metallight', STEEL[3:], (16, 8, 2), 0.8)
    p.speckle(r, 200, 0.88, 1.08)
    return p


@tile
def brass():
    r = rnd_for('brass')
    p = field('brass', ['#7c5b36', '#9a7440', '#bb9450', '#d8b566', '#f0d58c'], (16, 8, 3), 0.9)
    p.speckle(r, 160, 0.86, 1.1)
    return p


@tile
def beam():
    r = rnd_for('beam')
    p = Pic(N, N)
    boards(p, r, WOOD[:5], False, 24, 0.55)
    return p


@tile
def stoneplain():
    r = rnd_for('stoneplain')
    p = field('stoneplain', SLATE[2:6], (16, 8, 3), 0.9)
    p.speckle(r, 220, 0.86, 1.12)
    cracks(p, r, 3, 0.72)
    return p


@tile
def courtstone():
    r = rnd_for('courtstone')
    p = field('courtstone', NAVY[2:], (16, 8, 3), 0.9)
    p.speckle(r, 220, 0.86, 1.12)
    cracks(p, r, 3, 0.7)
    return p


@tile
def glowwarm():
    p = Pic(N, N)
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - 23.5, y - 23.5) / 34
            p.set(x, y, mix('#fff3c8', '#ffb258', min(1, d)), 128)
    return p


@tile
def glowteal():
    p = Pic(N, N)
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - 23.5, y - 23.5) / 34
            p.set(x, y, mix('#eafffb', '#46dfe0', min(1, d)), 128)
    return p


@tile
def glowred():
    p = Pic(N, N)
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - 23.5, y - 23.5) / 34
            p.set(x, y, mix('#ffe0c8', '#ff4a4a', min(1, d)), 128)
    return p


# ------------------------------------------------------------------ the Lantern Stair
LACQ = ['#4a0f2a', '#6e1730', '#962338', '#bd3440', '#de5449', '#f58a62']


@tile
def cracked():
    """A wall that's waiting for an excuse: loose stones, and dark between them."""
    r = rnd_for('cracked')
    p = Pic(N, N, '#171029')
    for (x, y, w, h) in [(1, 1, 15, 12), (19, 0, 13, 10), (35, 2, 12, 13), (0, 16, 11, 13), (14, 14, 17, 11), (34, 18, 13, 11),
                         (2, 32, 14, 14), (19, 28, 12, 9), (18, 40, 15, 7), (35, 32, 12, 14)]:
        p.bevel(x, y, w, h, pick(SLATE[1:5], r.random()), 1.25, 0.6)
    p.speckle(r, 380, 0.84, 1.12)
    cracks(p, r, 9, 0.5)
    for (x, y) in [(17, 13), (18, 14), (32, 12), (33, 15), (12, 30), (17, 27), (33, 30), (17, 38), (34, 47), (16, 46), (32, 17), (13, 15)]:
        p.glow(x, y, 3, 3, '#ff9a5a', 0.75)
    return p


@tile
def lacquer():
    """Red panels between dark posts, gold at the joints."""
    r = rnd_for('lacquer')
    p = Pic(N, N, LACQ[2])
    for x in range(N):
        for y in range(N):
            p.set(x, y, pick(LACQ[1:4], 0.45 + 0.2 * math.sin(x * 0.9 + math.sin(y * 0.13) * 2) + r.uniform(-0.1, 0.1)))
    for x in (0, 24):
        p.bevel(x, 0, 6, 48, '#2a1638', 1.3, 0.55)
    p.bevel(0, 0, 48, 6, '#2a1638', 1.3, 0.55)
    p.bevel(0, 40, 48, 8, '#2a1638', 1.3, 0.55)
    p.rect(0, 6, 48, 1, '#d9a24a')
    p.rect(0, 39, 48, 1, '#d9a24a')
    for x in (1, 25):
        for y in (2, 43):
            p.rect(x, y, 4, 2, '#ffd27a')
    grime(p, r, 10, 0.88)
    return p


@tile
def lacquerwin():
    """The same wall with a lit paper window."""
    p = lacquer()
    for x0 in (8, 32):
        for y in range(11, 34):
            for x in range(x0, x0 + 14):
                k = math.hypot((x - x0 - 7) / 10, (y - 22) / 15)
                p.glow(x, y, 1, 1, mix('#fff0b4', '#ff9d4a', min(1, k)), 0.95)
        for y in (11, 18, 26, 33):
            p.rect(x0, y, 14, 1, '#3a1730')
        for x in (x0, x0 + 4, x0 + 9, x0 + 13):
            p.rect(x, 11, 1, 23, '#3a1730')
    return p


@tile
def redroof():
    r = rnd_for('redroof')
    p = Pic(N, N, '#123c4c')
    cols = ['#1b6a72', '#23808a', '#1c5a6c', '#2f97a0']
    for j in range(6):
        for i in range(-1, 9):
            x, y = i * 6 + (3 if j % 2 else 0), j * 8
            c = r.choice(cols)
            p.rect(x, y, 5, 7, c)
            p.rect(x + 1, y, 2, 7, shade(c, 1.22))
            p.rect(x, y + 6, 5, 2, shade(c, 0.6))
            p.set(x + 2, y + 5, '#8be0d8')
    p.speckle(r, 160, 0.84, 1.14)
    return p


@tile
def goldtrim():
    r = rnd_for('goldtrim')
    p = field('goldtrim', ['#8d5f2a', '#b98236', '#e0a94a', '#ffd27a'], (16, 8, 3), 0.9)
    p.speckle(r, 160, 0.86, 1.1)
    return p


@tile
def stairstone():
    r = rnd_for('stairstone')
    p = Pic(N, N, '#4a4560')
    p.wrap = True
    for j in range(3):
        off = 8 if j % 2 else 0
        for i in range(-1, 3):
            c = mix('#8b8499', '#b3a8b4', r.random())
            p.bevel(i * 24 + off, j * 16, 23, 15, c, 1.2, 0.68)
    p.speckle(r, 320, 0.86, 1.12)
    cracks(p, r, 4, 0.7)
    return p


# ------------------------------------------------------------------ furniture fronts (one tile = one face)
@tile
def crate():
    r = rnd_for('crate')
    p = Pic(N, N)
    boards(p, r, WOOD[1:], True, 12, 0.5)
    c = WOOD[3]
    p.bevel(0, 0, 48, 7, c, 1.25, 0.5)
    p.bevel(0, 41, 48, 7, c, 1.25, 0.5)
    p.bevel(0, 0, 7, 48, c, 1.25, 0.5)
    p.bevel(41, 0, 7, 48, c, 1.25, 0.5)
    for i in range(34):
        for k in range(-2, 3):
            p.set(7 + i + k, 7 + i, shade(c, (0.6, 1.2, 1.05, 0.9, 0.5)[k + 2]))
    rivets(p, [(2, 2), (43, 2), (2, 43), (43, 43)], '#8f8a94')
    return p


@tile
def cratetop():
    r = rnd_for('cratetop')
    p = Pic(N, N)
    boards(p, r, WOOD[2:], False, 12, 0.5)
    for a in ((0, 0, 48, 5), (0, 43, 48, 5), (0, 0, 5, 48), (43, 0, 5, 48)):
        p.bevel(*a, WOOD[4], 1.2, 0.55)
    return p


@tile
def chest():
    r = rnd_for('chest')
    p = Pic(N, N)
    boards(p, r, WOOD[1:5], True, 12, 0.5)
    for x in (0, 40):
        p.bevel(x, 0, 8, 48, '#b28b4c', 1.3, 0.5)
    p.bevel(0, 0, 48, 6, '#b28b4c', 1.3, 0.5)
    p.bevel(0, 18, 48, 5, '#8d6c40', 1.3, 0.5)
    p.bevel(18, 12, 12, 16, '#d9b765', 1.3, 0.5)
    p.rect(22, 18, 4, 5, '#2a1a2c')
    return p


@tile
def chestopen():
    p = chest()
    p.rect(6, 4, 36, 16, '#150d1f')
    p.rect(8, 16, 32, 4, '#2b1b30')
    return p


@tile
def locker():
    r = rnd_for('locker')
    p = Pic(N, N, STEEL[1])
    for i in range(2):
        c = '#567184'
        p.bevel(i * 24 + 1, 1, 22, 46, c, 1.25, 0.55)
        for y in (6, 9, 12):
            p.rect(i * 24 + 6, y, 12, 1, shade(c, 0.5))
            p.rect(i * 24 + 6, y + 1, 12, 1, shade(c, 1.2))
        p.rect(i * 24 + 17, 24, 2, 6, '#cfd8dc')
        p.rect(i * 24 + 17, 29, 2, 1, STEEL[1])
        p.rect(i * 24 + 6, 18, 8, 4, '#c9b98a')
    p.speckle(r, 180, 0.84, 1.08)
    grime(p, r, 12, 0.84)
    return p


@tile
def lockeropen():
    r = rnd_for('lockeropen')
    p = Pic(N, N, STEEL[1])
    for i in range(2):
        p.sunk(i * 24 + 1, 1, 22, 46, '#12172b')
        p.rect(i * 24 + 3, 14, 18, 1, STEEL[2])
        p.rect(i * 24 + 3, 32, 18, 1, STEEL[2])
        p.rect(i * 24 + 7, 5, 1, 6, STEEL[3])
    return p


@tile
def screen():
    r = rnd_for('screen')
    p = Pic(N, N, '#3b4260')
    p.bevel(0, 0, 48, 48, '#4c5575', 1.25, 0.55)
    p.rect(5, 5, 38, 30, '#0b2430')
    for y in range(6, 34):
        for x in range(6, 42):
            p.glow(x, y, 1, 1, '#0f4a52' if y % 2 else '#0c3a45', 0.5)
    for k in range(6):
        w = r.randint(10, 30)
        p.glow(9, 9 + k * 4, w, 2, '#8bfbe0', 0.95)
    for i in range(6):
        p.rect(6 + i * 6, 39, 4, 4, ('#d9615a', '#7f8ea9', '#7f8ea9', '#ffd27a', '#7f8ea9', '#7ffcf0')[i])
    return p


@tile
def screenoff():
    p = Pic(N, N, '#3b4260')
    p.bevel(0, 0, 48, 48, '#434b69', 1.2, 0.55)
    p.rect(5, 5, 38, 30, '#0c1122')
    for i in range(10):
        p.set(10 + i, 24 - i, '#24304a')
        p.set(12 + i, 26 - i, '#1b2540')
    for i in range(6):
        p.rect(6 + i * 6, 39, 4, 4, '#2c3350')
    return p


@tile
def books():
    r = rnd_for('books')
    p = Pic(N, N, WOOD[0])
    p.bevel(0, 0, 48, 48, WOOD[2], 1.2, 0.5)
    for k in range(3):
        y = 3 + k * 15
        p.rect(3, y, 42, 13, '#1c1022')
        x = 4
        while x < 43:
            w = r.randint(2, 4)
            h = r.randint(8, 12)
            if r.random() < 0.88:
                c = r.choice(['#a23f4c', '#3f6f8a', '#7a5a9a', '#b98b4a', '#4f7a5f', '#c9b089', '#59406a'])
                p.rect(x, y + 13 - h, w, h, c)
                p.rect(x, y + 13 - h, 1, h, shade(c, 1.25))
                p.rect(x, y + 13 - h + 2, w, 1, shade(c, 1.45))
            x += w
        p.rect(3, y + 13, 42, 2, WOOD[4])
    return p


@tile
def bedtop():
    r = rnd_for('bedtop')
    p = Pic(N, N, '#8a93b0')
    for y in range(N):
        for x in range(N):
            c = '#e8ddcf' if y < 13 else '#a8485a'
            p.set(x, y, shade(c, 1 + 0.08 * math.sin(x * 0.5 + y * 0.3)))
    p.bevel(8, 2, 32, 9, '#f6eee0', 1.1, 0.78)
    p.rect(0, 13, 48, 3, '#e2c1a0')
    for y in range(20, 48, 8):
        for x in range(N):
            p.mul(x, y, 0.84)
    p.speckle(r, 140, 0.88, 1.08)
    return p


@tile
def podfront():
    r = rnd_for('podfront')
    p = Pic(N, N, STEEL[2])
    p.bevel(0, 0, 48, 48, '#5b6d84', 1.25, 0.55)
    for y in range(5, 43):
        for x in range(8, 40):
            d = ((x - 23.5) / 15.5) ** 4 + ((y - 23.5) / 18.5) ** 4
            if d < 1:
                k = 0.5 + 0.5 * math.sin((x + y) * 0.32)
                p.glow(x, y, 1, 1, mix('#1d5c74', '#6fd2dc', k * 0.6 + (0.3 if d > 0.6 else 0)), 0.35)
    p.ball(24, 20, 5, 6, ['#10324a', '#174058', '#1f5069'])
    p.rect(17, 27, 14, 14, '#174058')
    rivets(p, [(2, 2), (43, 2), (2, 43), (43, 43)], '#8fa3b4')
    p.glow(21, 44, 6, 2, '#ff8a5a', 0.9)
    return p


@tile
def podopen():
    p = Pic(N, N, STEEL[2])
    p.bevel(0, 0, 48, 48, '#5b6d84', 1.25, 0.55)
    p.sunk(8, 5, 32, 38, '#1b2238')
    p.bevel(12, 8, 24, 32, '#7a3f52', 1.15, 0.7)
    p.rect(12, 14, 24, 1, '#54283e')
    p.rect(12, 24, 24, 1, '#54283e')
    p.bevel(15, 9, 18, 6, '#c9b9a8', 1.1, 0.8)
    p.glow(21, 44, 6, 2, '#8bfbc0', 0.9)
    return p


@tile
def doorsteel():
    r = rnd_for('doorsteel')
    p = Pic(N, N, STEEL[2])
    p.bevel(0, 0, 48, 48, '#6a7a86', 1.25, 0.5)
    for j in range(3):
        p.bevel(5, 4 + j * 14, 38, 11, '#5a6a7a', 1.2, 0.6)
    for y in range(18, 29):
        for x in range(5, 43):
            p.set(x, y, '#d8a13f' if ((x + y) // 5) % 2 else '#2c2740')
    grime(p, r, 18, 0.82)
    p.speckle(r, 180, 0.84, 1.08)
    return p


@tile
def doorwood():
    r = rnd_for('doorwood')
    p = Pic(N, N)
    boards(p, r, WOOD[1:5], False, 12, 0.5)
    p.bevel(0, 8, 48, 5, '#6b6377', 1.3, 0.5)
    p.bevel(0, 34, 48, 5, '#6b6377', 1.3, 0.5)
    p.ball(39, 25, 3, 3, ['#7c5b36', '#d8b566', '#fff0b8'])
    return p


@tile
def doorcourt():
    p = Pic(N, N, NAVY[1])
    p.bevel(0, 0, 48, 48, NAVY[2], 1.25, 0.5)
    for a in ((4, 4, 40, 40), (9, 9, 30, 30)):
        x, y, w, h = a
        for i in range(w):
            p.set(x + i, y, '#c2a254')
            p.set(x + i, y + h - 1, '#7c6638')
        for i in range(h):
            p.set(x, y + i, '#c2a254')
            p.set(x + w - 1, y + i, '#7c6638')
    for i in range(9):
        w = 4 - abs(i - 4)
        p.glow(24 - w, 20 + i, w * 2, 1, '#b8dcff', 0.85)
    return p


@tile
def windowlit():
    p = plankwall()
    p.bevel(8, 9, 32, 30, WOOD[1], 1.2, 0.5)
    for y in range(12, 36):
        for x in range(11, 37):
            p.glow(x, y, 1, 1, mix('#ffe9a8', '#ff9f4e', (y - 12) / 26), 0.95)
    p.rect(23, 12, 2, 24, WOOD[1])
    p.rect(11, 23, 26, 2, WOOD[1])
    return p


@tile
def windowdark():
    p = scrap()
    p.bevel(8, 9, 32, 30, STEEL[2], 1.2, 0.5)
    for y in range(12, 36):
        for x in range(11, 37):
            p.glow(x, y, 1, 1, mix('#ffe9a8', '#ff9f4e', (y - 12) / 26), 0.9)
    for x in (18, 29):
        p.rect(x, 12, 2, 24, STEEL[1])
    return p


@tile
def stove():
    r = rnd_for('stove')
    p = Pic(N, N, STEEL[1])
    p.bevel(0, 0, 48, 48, '#4a4560', 1.25, 0.5)
    p.sunk(9, 14, 30, 24, '#1a0f1c')
    for y in range(18, 36):
        for x in range(12, 36):
            k = (y - 18) / 18
            if r.random() < 0.3 + k:
                p.glow(x, y, 1, 1, pick(['#ff5a3a', '#ff8a3e', '#ffc05a', '#fff0a8'], r.random() * k + 0.1), 0.95)
    p.rect(8, 40, 32, 2, '#c9a24a')
    return p


@tile
def benchtop():
    r = rnd_for('benchtop')
    p = Pic(N, N)
    boards(p, r, WOOD[1:5], True, 12, 0.55)
    p.bevel(5, 6, 14, 4, '#8f9bb0', 1.3, 0.6)
    p.bevel(5, 10, 4, 9, '#6b4a44', 1.2, 0.6)
    p.disc(33, 14, 6, 5, '#46527a')
    p.disc(33, 14, 3, 2.4, '#1c2240')
    p.line(10, 34, 26, 28, '#c9d2dc')
    p.line(10, 35, 26, 29, '#66718c')
    p.rect(30, 30, 9, 7, '#c9a24a')
    p.glow(33, 32, 3, 3, TEAL, 0.9)
    p.set(22, 40, '#ffd27a')
    p.set(26, 42, '#c9d2dc')
    return p


@tile
def counter():
    r = rnd_for('counter')
    p = Pic(N, N)
    boards(p, r, WOOD[2:], True, 16, 0.6)
    p.bevel(0, 0, 48, 6, WOOD[5], 1.15, 0.6)
    return p


@tile
def generator():
    r = rnd_for('generator')
    p = Pic(N, N, STEEL[1])
    p.bevel(0, 0, 48, 48, '#5d5b7c', 1.25, 0.5)
    for i in range(4):
        p.sunk(4 + i * 7, 6, 5, 26, '#1a1c34')
    p.disc(38, 14, 7, 7, '#c9a24a')
    p.disc(38, 14, 5, 5, '#f4ead2')
    p.line(38, 14, 41, 10, '#c2464f')
    p.glow(34, 27, 3, 3, '#ff6a5a', 0.95)
    p.glow(40, 27, 3, 3, TEAL, 0.95)
    p.rect(4, 38, 40, 4, '#c9a24a')
    grime(p, r, 12, 0.82)
    return p


@tile
def breakeron():
    p = Pic(N, N, STEEL[1])
    p.bevel(0, 0, 48, 48, '#8d7b4a', 1.3, 0.5)
    p.sunk(5, 5, 38, 38, '#141a36')
    p.bevel(20, 8, 8, 32, '#3a4672', 1.2, 0.6)
    p.bevel(14, 9, 20, 9, '#c2464f', 1.3, 0.55)
    for y in range(8, 40, 5):
        p.glow(8, y, 3, 3, TEAL, 1)
        p.glow(37, y, 3, 3, TEAL, 1)
    return p


@tile
def breakeroff():
    p = Pic(N, N, STEEL[1])
    p.bevel(0, 0, 48, 48, '#6f6244', 1.3, 0.5)
    p.sunk(5, 5, 38, 38, '#10142a')
    p.bevel(20, 8, 8, 32, '#2c3558', 1.2, 0.6)
    p.bevel(14, 30, 20, 9, '#8a3440', 1.2, 0.55)
    for y in range(8, 40, 5):
        p.rect(8, y, 3, 3, '#24304f')
        p.rect(37, y, 3, 3, '#24304f')
    return p


@tile
def barrel():
    r = rnd_for('barrel')
    p = Pic(N, N)
    for x in range(N):
        k = 0.55 + 0.75 * math.sin((x + 6) / 60 * math.pi)
        for y in range(N):
            c = shade(WOOD[3], k + (0.08 if (x // 8) % 2 else -0.04))
            p.set(x, y, shade(c, 0.55) if x % 8 == 7 else c)
    for y in (4, 5, 6, 40, 41, 42, 22, 23, 24):
        for x in range(N):
            k = 0.5 + 0.8 * math.sin((x + 6) / 60 * math.pi)
            p.set(x, y, shade('#6b7488', k * (1.15 if y in (4, 22, 40) else 0.8)))
    p.speckle(r, 160, 0.86, 1.1)
    return p


@tile
def barrelred():
    r = rnd_for('barrelred')
    p = Pic(N, N)
    for x in range(N):
        k = 0.5 + 0.8 * math.sin((x + 6) / 60 * math.pi)
        for y in range(N):
            p.set(x, y, shade('#b8393f', k * (0.8 if y in (15, 16, 32, 33) else 1)))
    for y in range(17, 32):
        for x in range(15, 33):
            if abs(x - 24) + abs(y - 24) * 1.0 < 8:
                p.set(x, y, '#ffd27a')
    p.rect(23, 19, 2, 6, '#3a1430')
    p.rect(23, 27, 2, 2, '#3a1430')
    grime(p, r, 10, 0.8)
    p.speckle(r, 200, 0.82, 1.08)
    return p


@tile
def tablet():
    """Crown writing, cut into pale stone and still glowing."""
    r = rnd_for('tablet')
    p = field('tablet', ['#c9a08c', '#d9b39c', '#e6c6ae', '#f0d8c2'], (16, 6, 3), 0.9)
    p.rect(5, 4, 38, 40, '#3a3470')
    p.bevel(6, 5, 36, 38, '#4a4488', 0.85, 1.15)
    for y in range(8, 41, 4):
        x = 9
        while x < 38:
            w = r.randint(1, 3)
            p.glow(x, y, w, 1, '#a9c8ff', 0.95)
            if r.random() < 0.6:
                p.glow(x, y + 1, 1, 1, '#a9c8ff', 0.8)
            x += w + 1
    return p


@tile
def poster():
    r = rnd_for('poster')
    p = shelterwall()
    p.rect(9, 5, 30, 36, '#e4d3ac')
    p.rect(9, 5, 30, 36, '#e4d3ac')
    p.rect(11, 7, 26, 20, '#c2464f')
    p.ball(24, 18, 6, 7, ['#7c5b36', '#d8b566', '#fff0b8'])
    for i in range(5):
        p.rect(14 + i * 4, 10 + abs(i - 2), 2, 6, '#ffd27a')
    for y in (30, 33, 36):
        p.rect(13, y, r.randint(14, 22), 1, '#4a3550')
    p.speckle(r, 160, 0.8, 1.04)
    return p


@tile
def notice():
    r = rnd_for('notice')
    p = Pic(N, N)
    boards(p, r, WOOD[1:5], True, 12, 0.55)
    for a in ((0, 0, 48, 4), (0, 44, 48, 4), (0, 0, 4, 48), (44, 0, 4, 48)):
        p.bevel(*a, WOOD[3], 1.2, 0.5)
    for x, y, w, h, c in ((7, 7, 12, 15, '#efe3c4'), (22, 9, 10, 12, '#e0c9a4'), (33, 6, 9, 14, '#f4ecd8'), (9, 26, 14, 13, '#e8d3b8'), (27, 25, 14, 16, '#efe3c4')):
        p.rect(x, y, w, h, c)
        p.set(x + w // 2, y, '#c2464f')
        for k in range(3, h - 2, 3):
            p.rect(x + 2, y + k, w - r.randint(4, 6), 1, '#6b5670')
    return p


@tile
def plate9():
    """The shelter's number, stenciled on the wall."""
    p = shelterwall()
    p.bevel(9, 4, 30, 34, '#7b8b98', 1.25, 0.55)
    for x, y, w, h in ((17, 9, 14, 4), (17, 9, 4, 12), (27, 9, 4, 24), (17, 18, 14, 4), (17, 29, 14, 4)):
        p.rect(x, y, w, h, '#2c2f4e')
    rivets(p, [(11, 6), (35, 6), (11, 34), (35, 34)], '#c9d2dc')
    return p


def main():
    pad, cell, cols = 8, 64, 16
    rows = (len(TILES) + cols - 1) // cols
    assert rows <= 16
    page = Image.new('RGBA', (cell * cols, cell * cols), (0, 0, 0, 255))
    names = {}
    for i, (name, fn) in enumerate(TILES):
        a = fn().a
        a[:, :, 3] = np.maximum(a[:, :, 3], 128)
        # repeat the edges around the tile so neighbors never bleed in
        big = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='wrap')
        page.paste(Image.fromarray(big, 'RGBA'), (i % cols * cell, i // cols * cell))
        names[name] = i
    page.save(OUT / 'tiles.webp', lossless=True, quality=100, method=6, exact=True)
    json.dump({'size': cell * cols, 'cell': cell, 'pad': pad, 'px': N, 'names': names},
              open(OUT / 'tiles.json', 'w'), separators=(',', ':'))
    print(len(TILES), 'tiles', (OUT / 'tiles.webp').stat().st_size // 1024, 'KB')
    view = Image.new('RGB', (cols * 100, rows * 112), (30, 30, 40))
    from PIL import ImageDraw
    d = ImageDraw.Draw(view)
    for i, (name, _) in enumerate(TILES):
        x, y = i % cols * cell + pad, i // cols * cell + pad
        t = page.crop((x, y, x + N, y + N)).convert('RGB').resize((96, 96), 0)
        view.paste(t, (i % cols * 100 + 2, i // cols * 112 + 2))
        d.text((i % cols * 100 + 3, i // cols * 112 + 99), f'{i} {name}', fill=(255, 255, 255))
    if len(sys.argv) > 1:
        view.save(sys.argv[1])


if __name__ == '__main__':
    main()
