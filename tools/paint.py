"""Small pixel-painting kit used by build_tiles.py and build_props.py."""
import math
import random
import numpy as np
from PIL import Image


def rgb(c):
    if isinstance(c, (tuple, list, np.ndarray)):
        return tuple(int(v) for v in c[:3])
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def shade(c, k):
    """k below 1 darkens toward deep violet, above 1 lightens toward warm cream."""
    return mix(c, '#140c26', 1 - k) if k < 1 else mix(c, '#fff0d0', min(1, k - 1))


def ramp(colors, t):
    t = max(0.0, min(0.9999, t)) * (len(colors) - 1)
    i = int(t)
    return mix(colors[i], colors[i + 1], t - i)


def pick(colors, t):
    """Hard steps instead of a blend: reads as pixel art."""
    return rgb(colors[max(0, min(len(colors) - 1, int(t * len(colors))))])


class Pic:
    def __init__(self, w, h, fill=None):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), np.uint8)
        if fill is not None:
            self.a[:, :, :3] = rgb(fill)
            self.a[:, :, 3] = 255
        self.wrap = False

    def set(self, x, y, c, alpha=255):
        x, y = int(math.floor(x)), int(math.floor(y))
        if self.wrap:
            x %= self.w
            y %= self.h
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            self.a[y, x, :3] = rgb(c)
            self.a[y, x, 3] = alpha

    def get(self, x, y):
        if self.wrap:
            x %= self.w
            y %= self.h
        return tuple(int(v) for v in self.a[y, x, :3])

    def has(self, x, y):
        return 0 <= x < self.w and 0 <= y < self.h and self.a[y, x, 3] > 0

    def mul(self, x, y, k):
        if self.wrap:
            x %= self.w
            y %= self.h
        if self.has(x, y):
            self.a[y, x, :3] = shade(self.a[y, x, :3], k)

    def rect(self, x, y, w, h, c, alpha=255):
        for j in range(int(h)):
            for i in range(int(w)):
                self.set(x + i, y + j, c, alpha)
        return self

    def bevel(self, x, y, w, h, c, hi=1.22, lo=0.68):
        """A raised panel: light on top and left, dark at the bottom and right."""
        self.rect(x, y, w, h, c)
        for i in range(w):
            self.set(x + i, y, shade(c, hi))
            self.set(x + i, y + h - 1, shade(c, lo))
        for j in range(h):
            self.set(x + w - 1, y + j, shade(c, lo + 0.08))
            if j < h - 1:
                self.set(x, y + j, shade(c, hi - 0.08))
        return self

    def sunk(self, x, y, w, h, c):
        return self.bevel(x, y, w, h, c, hi=0.6, lo=1.15)

    def line(self, x0, y0, x1, y1, c, alpha=255):
        n = int(max(abs(x1 - x0), abs(y1 - y0), 1))
        for i in range(n + 1):
            self.set(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c, alpha)
        return self

    def ball(self, cx, cy, rx, ry, colors, lx=0.55, ly=-0.75):
        """A shaded blob. colors run dark to light; the light comes from the upper right."""
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                d = dx * dx + dy * dy
                if d > 1:
                    continue
                nz = math.sqrt(1 - d)
                l = dx * lx + dy * ly + nz * 0.55
                self.set(x, y, pick(colors, 0.5 + l * 0.52))
        return self

    def disc(self, cx, cy, rx, ry, c, alpha=255):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1:
                    self.set(x, y, c, alpha)
        return self

    def poly(self, pts, c):
        """Filled polygon."""
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            for i in range(len(pts)):
                (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % len(pts)]
                yy = y + 0.5
                if (y0 <= yy < y1) or (y1 <= yy < y0):
                    xs.append(x0 + (yy - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for x in range(int(round(a)), int(round(b))):
                    self.set(x, y, c(x, y) if callable(c) else c)
        return self

    def outline(self, c='#160f26'):
        src = self.a[:, :, 3] > 40
        pad = np.pad(src, 1)
        near = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
        edge = near & ~src
        self.a[edge, :3] = rgb(c)
        self.a[edge, 3] = 255
        return self

    def speckle(self, rnd, n, lo=0.8, hi=1.2):
        for _ in range(n):
            self.mul(rnd.randrange(self.w), rnd.randrange(self.h), rnd.uniform(lo, hi))
        return self

    def glow(self, x, y, w=1, h=1, c='#7ffcf0', power=1.0):
        """Pixels that shine in the dark. Stored as alpha 128 to 255 (tiles only)."""
        for j in range(h):
            for i in range(w):
                self.set(x + i, y + j, c, int(255 - 127 * power))
        return self

    def image(self):
        return Image.fromarray(self.a, 'RGBA')


def noise2(w, h, cell, seed):
    """Smooth noise that wraps around, 0 to 1."""
    rnd = np.random.RandomState(seed)
    gw, gh = max(1, w // cell), max(1, h // cell)
    g = rnd.rand(gh, gw)
    ys, xs = np.mgrid[0:h, 0:w]
    fx, fy = xs / w * gw, ys / h * gh
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    tx, ty = fx - x0, fy - y0
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    g00, g10 = g[y0 % gh, x0 % gw], g[y0 % gh, (x0 + 1) % gw]
    g01, g11 = g[(y0 + 1) % gh, x0 % gw], g[(y0 + 1) % gh, (x0 + 1) % gw]
    return (g00 * (1 - tx) + g10 * tx) * (1 - ty) + (g01 * (1 - tx) + g11 * tx) * ty


def fractal(w, h, seed, cells=(24, 12, 6, 3)):
    out = np.zeros((h, w))
    total = 0
    for i, c in enumerate(cells):
        k = 0.55 ** i
        out += noise2(w, h, c, seed + i * 17) * k
        total += k
    out /= total
    return (out - out.min()) / (out.max() - out.min() + 1e-9)
