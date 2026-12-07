"""Sigil sanctum concept pictures (design proposal, candidate; not game code).

A sanctum is a small rock inside a bubble, laced with modern tuning gear, with an old
wizard's building on it, spinning slowly. This script draws three of them (the Ninth, a
tower; the Keep, a little castle; the Leaner, a crooked house) as a still pose and four spin
frames, at the game's scale beside the Kestrel and enlarged, plus a docking mock with the
flight HUD and a mock of the sanctum's sigil counter.

How it is drawn (art/style/depth-and-shapes.md):
- The rock and its building are authored upright (north) as a small "G-buffer": a palette
  ramp and a surface normal per pixel, like the game's sprite-light pipeline. Each frame
  turns that picture in the screen plane (nearest neighbour, whole pixels) and lights the
  turned normals from the upper left, so the light stays put while the house goes round.
- The gimbal ring and the bubble are 3D: modelled as points in space, projected with a
  slight perspective, the far half drawn first, darker and broken, behind the rock; the
  near half on top. One prism glint on the bubble (ours).
- Colours only from art/style/palette.json, hard alpha, no blur or gradients.

Needs the compiled sprites (run `npm run art:compile` first; public/assets is read only).
Offline and deterministic. Text on the mocks uses DejaVu Sans / Sans Mono when installed
(the game's monospace fallback on Linux), drawn without anti-aliasing; otherwise a 3x5
pixel font.

    python3 -I docs/design/magitech/sanctums/sanctums.py <repo root> <out dir>
"""
import json
import math
import os
import random
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'docs/design/magitech/sanctums'

PAL = {k: [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in v]
       for k, v in json.load(open(f'{ROOT}/art/style/palette.json'))['ramps'].items()}
ALLOWED = {c for ramp in PAL.values() for c in ramp}


def C(ramp, i):
    r = PAL[ramp]
    return r[max(0, min(len(r) - 1, i))]


NAVY0 = C('space-navy', 0)
SPRITES = json.load(open(f'{ROOT}/public/assets/sprites.json'))['frames']
ATLAS = Image.open(f'{ROOT}/public/assets/sprites.png').convert('RGBA')


def sprite(key):
    f = SPRITES[key]['frame']
    return ATLAS.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


# ---------------------------------------------------------------- 3x5 pixel font (labels on the sheets)
GLYPHS = {
    'A': '010101111101101', 'B': '110101110101110', 'C': '011100100100011', 'D': '110101101101110',
    'E': '111100110100111', 'F': '111100110100100', 'G': '011100101101011', 'H': '101101111101101',
    'I': '111010010010111', 'J': '001001001101010', 'K': '101101110101101', 'L': '100100100100111',
    'M': '101111111101101', 'N': '110101101101101', 'O': '010101101101010', 'P': '110101110100100',
    'Q': '010101101011001', 'R': '110101110101101', 'S': '011100010001110', 'T': '111010010010010',
    'U': '101101101101111', 'V': '101101101101010', 'W': '101101111111101', 'X': '101101010101101',
    'Y': '101101010010010', 'Z': '111001010100111', '0': '111101101101111', '1': '010110010010111',
    '2': '110001010100111', '3': '110001010001110', '4': '101101111001001', '5': '111100110001110',
    '6': '011100110101010', '7': '111001010010010', '8': '010101010101010', '9': '010101011001110',
    '.': '000000000000010', '-': '000000111000000', ' ': '000000000000000', ':': '000010000010000',
    '/': '001001010100100', '?': '110001010000010', '%': '101001010100101', '+': '000010111010000',
    '=': '000111000111000', '(': '010100100100010', ')': '010001001001010', ',': '000000000010100',
    "'": '010010000000000', '!': '010010010000010', '>': '100010001010100', '<': '001010100010001',
}


def ptext(img, s, x, y, col, scale=1):
    cx = x
    for ch in s.upper():
        g = GLYPHS.get(ch, GLYPHS['-'])
        for i in range(15):
            if g[i] == '1':
                for dx in range(scale):
                    for dy in range(scale):
                        px, py = cx + (i % 3) * scale + dx, y + (i // 3) * scale + dy
                        if 0 <= px < img.width and 0 <= py < img.height:
                            img.putpixel((px, py), col + (255,))
        cx += 4 * scale


# ---------------------------------------------------------------- UI fonts for the mocks (hard pixels)
def _font(names, size):
    for n in names:
        for d in ('/usr/share/fonts/truetype/dejavu', '/usr/share/fonts/TTF', '/Library/Fonts', 'C:/Windows/Fonts'):
            p = os.path.join(d, n)
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return None


def utext(img, s, x, y, col, size=16, mono=True, bold=False):
    """Draw UI text with no anti-aliasing (every pixel a palette colour). Returns the width."""
    names = (['DejaVuSansMono-Bold.ttf'] if bold else ['DejaVuSansMono.ttf']) if mono else (['DejaVuSans-Bold.ttf'] if bold else ['DejaVuSans.ttf'])
    f = _font(names, size)
    if f is None:
        sc = max(1, size // 7)
        ptext(img, s, x, y + 2, col, sc)
        return len(s) * 4 * sc
    d = ImageDraw.Draw(img)
    d.fontmode = '1'
    d.text((x, y), s, font=f, fill=col + (255,))
    return int(d.textlength(s, font=f))


def utext_w(s, size=16, mono=True, bold=False):
    names = (['DejaVuSansMono-Bold.ttf'] if bold else ['DejaVuSansMono.ttf']) if mono else (['DejaVuSans-Bold.ttf'] if bold else ['DejaVuSans.ttf'])
    f = _font(names, size)
    if f is None:
        return len(s) * 4 * max(1, size // 7)
    return int(ImageDraw.Draw(Image.new('RGB', (1, 1))).textlength(s, font=f))


# ---------------------------------------------------------------- pixel helpers
def put(img, x, y, col):
    x, y = int(math.floor(x)), int(math.floor(y))
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), col + (255,))


def bresenham(x0, y0, x1, y1):
    x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    pts = []
    while True:
        pts.append((x0, y0))
        if x0 == x1 and y0 == y1:
            return pts
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def line(img, x0, y0, x1, y1, col, dotted=0):
    for i, (x, y) in enumerate(bresenham(x0, y0, x1, y1)):
        if dotted and i % (dotted + 1):
            continue
        put(img, x, y, col)


def rect(img, x0, y0, x1, y1, col):
    for x in range(int(x0), int(x1) + 1):
        for y in range(int(y0), int(y1) + 1):
            put(img, x, y, col)


def frame_rect(img, x0, y0, x1, y1, col):
    line(img, x0, y0, x1, y0, col)
    line(img, x0, y1, x1, y1, col)
    line(img, x0, y0, x0, y1, col)
    line(img, x1, y0, x1, y1, col)


def round_box(img, x0, y0, x1, y1, fill, edge, r=6):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            cx = min(max(x, x0 + r), x1 - r)
            cy = min(max(y, y0 + r), y1 - r)
            d = math.hypot(x - cx, y - cy)
            if d > r:
                continue
            if d > r - 1.5:
                put(img, x, y, edge)
            elif fill is not None:
                put(img, x, y, fill)


def paste(dst, src, x, y):
    dst.alpha_composite(src, (int(x), int(y)))


def upscale(img, k):
    return img.resize((img.width * k, img.height * k), Image.NEAREST)


def make_bg(w, h, seed, dust=0.02, stars=0.006):
    rnd = random.Random(seed)
    img = Image.new('RGBA', (w, h), NAVY0 + (255,))
    for y in range(h):
        for x in range(w):
            r = rnd.random()
            if r < stars:
                img.putpixel((x, y), rnd.choice([C('steel', 1), C('space-navy', 3), C('space-navy', 3), C('steel', 2)]) + (255,))
            elif r < stars + dust:
                img.putpixel((x, y), C('space-navy', 1) + (255,))
    return img


# ---------------------------------------------------------------- the G-buffer: ramp + normal per pixel
LIGHT = (-0.6, -0.6, 0.55)
_ll = math.sqrt(sum(v * v for v in LIGHT))
LIGHT = tuple(v / _ll for v in LIGHT)


def norm3(x, y, z):
    l = math.sqrt(x * x + y * y + z * z) or 1.0
    return (x / l, y / l, z / l)


class GBuf:
    """An upright picture of the rock and its building: per pixel a ramp, a normal, a tone offset
    (mortar, joints, ridges), or a fixed emissive tone (lit windows, screens, veins)."""

    def __init__(self, size):
        self.n = size
        self.c = size // 2
        self.px = {}

    def set(self, x, y, ramp, n=(0, 0, 1), off=0, emis=None, part='body'):
        x, y = int(math.floor(x)), int(math.floor(y))
        if -self.c <= x < self.c and -self.c <= y < self.c:
            self.px[(x, y)] = (ramp, n, off, emis, part)

    def get(self, x, y):
        return self.px.get((x, y))

    def offset(self, x, y, d):
        p = self.px.get((x, y))
        if p:
            self.px[(x, y)] = (p[0], p[1], p[2] + d, p[3], p[4])

    # -- primitives (local coords: origin at the rock's centre, y down, the building stands toward -y)
    def rock(self, r0, harm, ramp, craters=(), part='rock'):
        def rad(a):
            return r0 * (1 + sum(k_a * math.sin(k * a + ph) for k, k_a, ph in harm))
        R = int(r0 * 1.5) + 2
        for y in range(-R, R):
            for x in range(-R, R):
                px, py = x + 0.5, y + 0.5
                d = math.hypot(px, py)
                a = math.atan2(py, px)
                r = rad(a)
                if d > r:
                    continue
                t = d / r
                nz = math.sqrt(max(0.0, 1 - t * t)) + 0.08
                # low, broad lumps (structural, not noise): tilt the normal in patches
                bx = 0.35 * math.sin(px * 0.31 + py * 0.17 + 1.3) + 0.25 * math.sin(py * 0.43 - px * 0.12)
                by = 0.35 * math.sin(py * 0.29 - px * 0.21 + 0.4) + 0.25 * math.sin(px * 0.37 + 2.1)
                n = norm3(px / r + bx * t, py / r + by * t, nz)
                off = 0
                for (cx, cy, cr) in craters:
                    dd = math.hypot(px - cx, py - cy)
                    if dd < cr:
                        n = norm3(-(px - cx) / cr * 0.9, -(py - cy) / cr * 0.9, 0.5)
                        off = -1 if dd < cr * 0.45 else 0
                    elif dd < cr + 1.2:
                        n = norm3((px - cx) / cr * 0.8, (py - cy) / cr * 0.8, 0.6)
                self.set(x, y, ramp, n, off, part=part)
        return rad

    def cyl(self, xc, hw, ytop, ybot, ramp, courses=4, joints=5, part='house', taper=0.0):
        for y in range(int(ytop), int(ybot)):
            k = (y - ytop) / max(1, (ybot - ytop))
            w = hw * (1 - taper * (1 - k))
            for x in range(int(math.floor(xc - w)), int(math.ceil(xc + w))):
                u = (x + 0.5 - xc) / max(0.5, w)
                if abs(u) > 1:
                    continue
                n = norm3(u * 0.95, 0, math.sqrt(max(0.0, 1 - 0.9 * u * u)) + 0.1)
                off = 0
                row = int(y - ytop)
                if courses and row % courses == courses - 1:
                    off = -1
                elif joints and abs(u) < 0.85 and (x + (row // courses) * 3) % joints == 0:
                    off = -1
                self.set(x, y, ramp, n, off, part=part)

    def cone(self, xc, hw, ybase, ytip, ramp, rows=3, part='roof', lean=0.0):
        for y in range(int(ytip), int(ybase) + 1):
            k = (y - ytip) / max(1, (ybase - ytip))
            w = max(0.6, hw * k)
            cx = xc + lean * (1 - k)
            for x in range(int(math.floor(cx - w)), int(math.ceil(cx + w))):
                u = (x + 0.5 - cx) / w
                if abs(u) > 1:
                    continue
                n = norm3(u * 0.9, -0.45, math.sqrt(max(0.0, 1 - 0.8 * u * u)))
                off = -1 if rows and (int(y - ytip) % rows == rows - 1) and k > 0.2 else 0
                if rows and off == 0 and k > 0.3 and (x + int(y - ytip) // rows * 2) % 4 == 0:
                    off = -1
                self.set(x, y, ramp, n, off, part=part)

    def box(self, x0, y0, x1, y1, ramp, part='house', courses=0, joints=0, bevel=True):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                n = (0, 0, 1)
                if bevel and x == x0:
                    n = norm3(-0.8, 0, 0.6)
                elif bevel and x == x1:
                    n = norm3(0.8, 0, 0.6)
                elif bevel and y == y0:
                    n = norm3(0, -0.8, 0.6)
                off = 0
                row = y - y0
                if courses and row % courses == courses - 1:
                    off = -1
                elif joints and x0 < x < x1 and (x + (row // max(1, courses)) * 3) % joints == 0:
                    off = -1
                self.set(x, y, ramp, n, off, part=part)

    def poly(self, pts, ramp, n=(0, 0, 1), off=0, emis=None, part='house'):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        for y in range(int(math.floor(min(ys))), int(math.ceil(max(ys))) + 1):
            for x in range(int(math.floor(min(xs))), int(math.ceil(max(xs))) + 1):
                if _inside(x + 0.5, y + 0.5, pts):
                    self.set(x, y, ramp, n, off, emis, part)

    def line(self, x0, y0, x1, y1, ramp, n=(0, 0, 1), off=0, emis=None, part='tech', dotted=0):
        for i, (x, y) in enumerate(bresenham(x0, y0, x1, y1)):
            if dotted and i % (dotted + 1):
                continue
            self.set(x, y, ramp, n, off, emis, part)

    def disc(self, cx, cy, r, ramp, emis=None, part='tech', sphere=True):
        R = int(r) + 1
        for y in range(-R, R + 1):
            for x in range(-R, R + 1):
                px, py = math.floor(cx) + x, math.floor(cy) + y
                dd = math.hypot(px + 0.5 - cx, py + 0.5 - cy)
                if dd <= r:
                    n = norm3((px + 0.5 - cx) / r, (py + 0.5 - cy) / r, 0.8) if sphere else (0, 0, 1)
                    self.set(px, py, ramp, n, 0, emis, part)

    def crystal(self, bx, by, ang, length, width, ramp, part='crystal'):
        """A pointed prism growing from (bx, by) toward angle `ang` (0 = local up): two facets and a ridge."""
        ax, ay = math.sin(ang), -math.cos(ang)
        qx, qy = -ay, ax
        tip = (bx + ax * length, by + ay * length)
        l = (bx - qx * width, by - qy * width)
        r = (bx + qx * width, by + qy * width)
        pts = [l, tip, r]
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        for y in range(int(math.floor(min(ys))) - 1, int(math.ceil(max(ys))) + 2):
            for x in range(int(math.floor(min(xs))) - 1, int(math.ceil(max(xs))) + 2):
                cx, cy = x + 0.5, y + 0.5
                if not _inside(cx, cy, pts):
                    continue
                side = (cx - bx) * qx + (cy - by) * qy
                n = norm3(qx * 0.75 * (1 if side > 0 else -1) + ax * 0.3, qy * 0.75 * (1 if side > 0 else -1) + ay * 0.3, 0.6)
                off = 1 if abs(side) < 0.6 else 0
                self.set(x, y, ramp, n, off, None, part)


def _inside(x, y, pts):
    inside = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def tone_for(ramp, lam, off):
    n = len(PAL[ramp])
    if lam < 0.2:
        lvl = 0
    elif lam < 0.6:
        lvl = 1
    elif lam < 0.84:
        lvl = 2
    else:
        lvl = 3
    idx = 1 + round(lvl * (n - 2) / 3) + off
    return max(0, min(n - 1, idx))


def render_body(gb, theta, size):
    """Turn the upright picture by theta (clockwise, radians) and light it from the upper left."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    c = size / 2
    ct, st = math.cos(theta), math.sin(theta)
    solid = set()
    for oy in range(size):
        for ox in range(size):
            dx, dy = ox + 0.5 - c, oy + 0.5 - c
            lx = ct * dx + st * dy
            ly = -st * dx + ct * dy
            p = gb.get(int(math.floor(lx)), int(math.floor(ly)))
            if not p:
                continue
            ramp, n, off, emis, part = p
            if emis is not None:
                col = C(emis[0], emis[1])
            else:
                nx = ct * n[0] - st * n[1]
                ny = st * n[0] + ct * n[1]
                lam = nx * LIGHT[0] + ny * LIGHT[1] + n[2] * LIGHT[2]
                col = C(ramp, tone_for(ramp, lam, off))
            img.putpixel((ox, oy), col + (255,))
            solid.add((ox, oy))
    # outline outside the silhouette in the darkest navy, as the game's recipes do
    out = []
    for (x, y) in solid:
        for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ddx, y + ddy)
            if q not in solid and 0 <= q[0] < size and 0 <= q[1] < size:
                out.append(q)
    for q in out:
        img.putpixel(q, NAVY0 + (255,))
    return img


# ---------------------------------------------------------------- the static frame and the bubble (3D)
class Overlay:
    def __init__(self, size):
        self.back = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        self.front = Image.new('RGBA', (size, size), (0, 0, 0, 0))


def project(p, c, R):
    """Slight perspective (depth-and-shapes §1): far points (z < 0, away from the camera) shrink."""
    away = -p[2] / R
    f = 6 / (6 + away)
    return c + p[0] * f, c + p[1] * f


def draw_ring(ov, c, Ra, a0, tilt, ramp='steel', ticks=True, bearings=True, Rb=None):
    """The gimbal: a steel ring tilted out of the screen plane. Far half behind the rock, near half on top."""
    d = (math.cos(a0), math.sin(a0), 0.0)
    w = (-math.sin(a0) * math.cos(tilt), math.cos(a0) * math.cos(tilt), math.sin(tilt))
    steps = 900
    for band, (tn, tf) in ((0, (3, 2)), (1, (2, 1))):
        rr = Ra - band
        for i in range(steps):
            t = 2 * math.pi * i / steps
            p = tuple(rr * (d[k] * math.cos(t) + w[k] * math.sin(t)) for k in range(3))
            sx, sy = project(p, c, Ra)
            near = p[2] > 0
            tone = tn if near else tf
            # the edge facing the light is a tone lighter on the near side
            if near and band == 0:
                ox, oy = sx - c, sy - c
                if (ox * -0.707 + oy * -0.707) > 0.55 * math.hypot(ox, oy):
                    tone = 4
            put(ov.front if near else ov.back, sx, sy, C(ramp, tone))
    if ticks:
        for i in range(36):
            t = 2 * math.pi * i / 36
            p = tuple((Ra + 2) * (d[k] * math.cos(t) + w[k] * math.sin(t)) for k in range(3))
            if p[2] > 0.15 * Ra:
                sx, sy = project(p, c, Ra)
                put(ov.front, sx, sy, C('coolant-teal', 3 if i % 3 == 0 else 2))
    pts = []
    if bearings:
        for t in (0.0, math.pi):
            p = tuple(Ra * (d[k] * math.cos(t) + w[k] * math.sin(t)) for k in range(3))
            sx, sy = project(p, c, Ra)
            ux, uy = (sx - c) / Ra, (sy - c) / Ra
            # a small block (bearing) with a violet emitter stone on its outer face
            bx, by = int(round(sx)), int(round(sy))
            for yy in range(-2, 3):
                for xx in range(-2, 3):
                    tone = 3 if (xx == -2 or yy == -2) else (1 if (xx == 2 or yy == 2) else 2)
                    put(ov.front, bx + xx, by + yy, C('steel', tone))
            put(ov.front, bx, by, C('coolant-teal', 3))
            ex, ey = bx + ux * 4, by + uy * 4
            put(ov.front, ex, ey, C('magic-violet', 4))
            put(ov.front, ex + ux, ey + uy, C('magic-violet', 3))
            put(ov.front, ex - uy, ey + ux, C('magic-violet', 2))
            put(ov.front, ex + uy, ey - ux, C('magic-violet', 2))
            if Rb:
                line(ov.front, bx + ux * 6, by + uy * 6, c + ux * (Rb - 2), c + uy * (Rb - 2), C('magic-violet', 2), dotted=1)
            pts.append((bx, by))
    return pts


def draw_bubble(ov, c, Rb, beta, seams=((0.95, 0.4), (1.25, 2.3)), glint=True, ramp='magic-violet', broken_far=True):
    """The bubble: a shell of light (an Arcshell the size of a house). Rim lit at the upper left and
    darker, broken at the lower right; two seams on tilted great circles turn slowly with beta."""
    steps = 1400
    ul = math.atan2(-1, -1)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        sx, sy = c + Rb * math.cos(a), c + Rb * math.sin(a)
        dd = abs((a - ul + math.pi) % (2 * math.pi) - math.pi)
        if dd < math.radians(50):
            put(ov.front, sx, sy, C(ramp, 4))
            if dd < math.radians(32):
                put(ov.front, c + (Rb - 1) * math.cos(a), c + (Rb - 1) * math.sin(a), C(ramp, 3))
        elif dd > math.radians(128):
            if i % 3:
                put(ov.front, sx, sy, C(ramp, 1))
        else:
            put(ov.front, sx, sy, C(ramp, 2))
    for k, (tilt, phi) in enumerate(seams):
        ph = phi + beta * (1 if k == 0 else -0.7)
        u = (math.cos(ph), math.sin(ph), 0.0)
        v = (-math.sin(ph) * math.cos(tilt), math.cos(ph) * math.cos(tilt), math.sin(tilt))
        for i in range(steps):
            t = 2 * math.pi * i / steps
            p = tuple((Rb - 1) * (u[j] * math.cos(t) + v[j] * math.sin(t)) for j in range(3))
            sx, sy = project(p, c, Rb)
            if p[2] > 0.06 * Rb:
                put(ov.front, sx, sy, C(ramp, 1))
            elif p[2] < -0.06 * Rb:
                if not broken_far or (i // 4) % 2 == 0:
                    put(ov.back, sx, sy, C(ramp, 0))
        # a node where each seam crosses the rim's near band: a measured mark
    if glint:
        gx, gy = c + (Rb - 3) * math.cos(ul), c + (Rb - 3) * math.sin(ul)
        put(ov.front, gx, gy, C('magic-prism', 1))
        put(ov.front, gx + 1, gy + 1, C(ramp, 5))


def draw_collar(ov, c, Rb, ang=math.pi / 2):
    """The dock collar: a steel arch set through the bubble, with two lamps and a teal guide light."""
    ux, uy = math.cos(ang), math.sin(ang)
    qx, qy = -uy, ux
    for s in range(-5, 6):
        for r in range(-4, 5):
            x = c + ux * (Rb + r) + qx * s
            y = c + uy * (Rb + r) + qy * s
            edge = abs(s) == 5 or r == 4
            inner = abs(s) <= 2 and r >= -1
            if inner:
                tone = C('space-navy', 1)
            elif edge:
                tone = C('steel', 1)
            elif s < -2:
                tone = C('steel', 3)
            elif s > 2:
                tone = C('steel', 2)
            else:
                tone = C('steel', 3) if r < -1 else C('steel', 2)
            put(ov.front, x, y, tone)
    for s in (-4, 4):
        put(ov.front, c + ux * (Rb + 5) + qx * s, c + uy * (Rb + 5) + qy * s, C('industrial-ochre', 4))
    put(ov.front, c + ux * (Rb + 2), c + uy * (Rb + 2), C('coolant-teal', 4))


def draw_orbiters(ov, c, theta, items):
    """Motes and loose stones from the old house on tilted orbits inside the bubble; the far side
    is a tone darker and passes behind the rock (drawn in the back layer)."""
    for (r, tilt, ph, speed, kind) in items:
        a = ph + theta * speed
        p = (r * math.cos(a), r * math.sin(a) * math.cos(tilt), r * math.sin(a) * math.sin(tilt))
        sx, sy = project(p, c, r)
        near = p[2] > 0
        layer = ov.front if near else ov.back
        if kind == 'mote':
            put(layer, sx, sy, C('magic-violet', 4 if near else 2))
        else:
            ramp = kind
            put(layer, sx, sy, C(ramp, 3 if near else 2))
            put(layer, sx + 1, sy, C(ramp, 2 if near else 1))
            put(layer, sx, sy + 1, C(ramp, 2 if near else 1))
            if near:
                put(layer, sx + 1, sy + 1, C(ramp, 1))


# ---------------------------------------------------------------- the three sanctums
SIZE = 200
RB = 88        # bubble radius
RA = 78        # gimbal ring radius (the house's tip stays inside it as it turns)


def tower():
    """The Ninth (Glass Shoal): a round stone wizard's tower with a slate cone, an orb dormer and
    arrow slits; screens on a bolted scaffold, a brass dial, a mast; Quor crystal spires grow
    from the grey Shoal rock, which is veined with humstone."""
    g = GBuf(SIZE)
    rad = g.rock(27, [(2, 0.06, 0.4), (3, 0.08, 1.9), (5, 0.04, 0.7), (7, 0.03, 2.2)], 'silicate-rock',
                 craters=[(-9, 8, 4), (11, 10, 3), (3, 17, 2.5), (-15, -4, 2.5)])
    # humstone veins (ours: violet, lit from inside)
    for pts in ([(-22, 2), (-17, -2), (-11, -1), (-6, -6)], [(5, 4), (10, 1), (17, 3)], [(-3, 22), (-1, 14)]):
        for (a, b) in zip(pts, pts[1:]):
            g.line(a[0], a[1], b[0], b[1], 'magic-violet', emis=('magic-violet', 3), part='vein')
    for (x, y) in ((-17, -2), (10, 1)):
        g.set(x, y, 'magic-violet', emis=('magic-violet', 5), part='vein')
    # Quor spires (their own violet ramp), growing at angles from the rock
    g.crystal(-19, -10, -0.9, 15, 3.2, 'quor-violet')
    g.crystal(-14, -16, -0.5, 10, 2.4, 'quor-violet')
    g.crystal(20, -6, 1.05, 12, 2.8, 'quor-violet')
    g.crystal(14, 18, 2.5, 9, 2.4, 'quor-violet')
    mound(g, 0, -21, 15, 5, 'silicate-rock')
    # the tower: plinth, shaft, corbel band, cone
    g.cyl(0, 10, -30, -19, 'belt-rock', courses=3, joints=4)
    g.cyl(0, 7.5, -51, -29, 'belt-rock', courses=4, joints=5)
    g.cyl(0, 9.5, -55, -50, 'belt-rock', courses=2, joints=3)
    for x in range(-9, 10, 3):     # crenel notches in the corbel band
        g.offset(x, -55, -2)
        g.offset(x, -54, -1)
    g.cone(0, 11, -55, -73, 'steel', rows=3)
    # the dormer with the old orb (violet, still lit)
    g.box(-4, -65, 3, -59, 'steel', part='roof')
    g.disc(-0.5, -62, 2.3, 'magic-violet', emis=('magic-violet', 3), part='orb')
    g.set(-1, -63, 'magic-violet', emis=('magic-violet', 5), part='orb')
    for (x, y) in ((-3, -60), (2, -60), (-3, -64), (2, -64)):
        g.set(x, y, 'klykk-brass', emis=('klykk-brass', 3), part='orb')
    # arrow slits: two violet (the tuning room), one warm lamp
    for (x, y, col) in ((-3, -47, ('magic-violet', 3)), (2, -40, ('exhaust', 2)), (-2, -34, ('magic-violet', 2))):
        for k in range(3):
            g.set(x, y + k, 'space-navy', emis=col, part='window')
    # a door at the foot, dark, with a lamp
    g.box(-2, -27, 1, -22, 'space-navy', bevel=False)
    g.set(2, -27, 'exhaust', emis=('exhaust', 2))
    # the refit: scaffold on the right with two screens, cables into the rock
    for y in range(-48, -24):
        g.set(9, y, 'steel', n=norm3(0.6, 0, 0.8), off=0, part='tech')
    for y in range(-48, -24, 4):
        g.line(8, y, 15, y, 'steel', part='tech')
    g.line(15, -48, 15, -25, 'steel', part='tech')
    g.box(10, -47, 14, -43, 'steel', part='tech', bevel=False)
    g.poly([(11, -46), (14, -46), (14, -44), (11, -44)], 'coolant-teal', emis=('coolant-teal', 3), part='screen')
    g.box(10, -40, 14, -36, 'steel', part='tech', bevel=False)
    g.poly([(11, -39), (14, -39), (14, -37), (11, -37)], 'coolant-teal', emis=('coolant-teal', 2), part='screen')
    g.set(12, -38, 'coolant-teal', emis=('coolant-teal', 4))
    g.line(15, -26, 22, -12, 'steel', part='tech')
    for i, (x, y) in enumerate(bresenham(15, -27, 22, -13)):
        if i % 3 == 0:
            g.set(x, y, 'coolant-teal', emis=('coolant-teal', 3), part='cable')
    # a brass gauge bolted on the tower face (the measurement of the house)
    g.disc(-3.5, -42.5, 2.6, 'klykk-brass', part='gauge')
    g.set(-4, -43, 'space-navy', emis=('space-navy', 1))
    g.set(-3, -44, 'klykk-brass', emis=('klykk-brass', 4))
    # the mast on the cone's tip with a red lamp
    g.line(0, -73, 0, -76, 'steel', n=norm3(-0.6, 0, 0.8), part='tech')
    g.set(-1, -75, 'steel', n=norm3(-0.6, 0, 0.8))
    g.set(1, -75, 'steel', n=norm3(0.6, 0, 0.8))
    g.set(0, -77, 'hazard-red', emis=('hazard-red', 3))
    return g


def castle():
    """The Keep (Ore Crown): a little keep with two round turrets and a gate, on a brown nickel rock;
    a Helix dish on one turret, Union solar panels on the other, both companies' lamps."""
    g = GBuf(SIZE)
    g.rock(28, [(2, 0.08, 2.4), (3, 0.05, 0.3), (4, 0.06, 1.2), (6, 0.03, 0.4)], 'belt-rock',
           craters=[(8, 10, 4), (-12, 12, 3), (-4, 2, 2.5), (16, -2, 2)])
    for pts in ([(-18, 8), (-10, 14), (-3, 12)], [(10, 18), (16, 10)]):
        for (a, b) in zip(pts, pts[1:]):
            g.line(a[0], a[1], b[0], b[1], 'magic-violet', emis=('magic-violet', 3), part='vein')
    mound(g, 0, -21, 22, 5, 'belt-rock')
    # humstone cluster at the gate (ours)
    g.crystal(-6, -22, -0.35, 7, 2.0, 'magic-violet')
    g.crystal(-3, -23, 0.15, 5, 1.6, 'magic-violet')
    # curtain wall and keep
    g.box(-16, -38, 16, -20, 'silicate-rock', courses=4, joints=6)
    for x in range(-16, 17, 4):          # merlons
        g.box(x, -41, x + 1, -39, 'silicate-rock', bevel=False)
    g.box(-8, -52, 8, -38, 'silicate-rock', courses=4, joints=5)
    for x in range(-8, 9, 4):
        g.box(x, -55, x + 1, -53, 'silicate-rock', bevel=False)
    # turrets with rust cones
    g.cyl(-17, 4.5, -50, -20, 'silicate-rock', courses=4, joints=0)
    g.cyl(17, 4.5, -50, -20, 'silicate-rock', courses=4, joints=0)
    g.cone(-17, 6, -50, -63, 'ragline-rust', rows=3)
    g.cone(17, 6, -50, -63, 'ragline-rust', rows=3)
    # gate, windows
    g.poly([(-3, -20), (-3, -27), (0, -30), (3, -27), (3, -20)], 'space-navy', emis=('space-navy', 1))
    g.set(0, -27, 'exhaust', emis=('exhaust', 2))
    for (x, y, col) in ((-4, -48, ('magic-violet', 3)), (3, -48, ('coolant-teal', 3)), (-17, -40, ('exhaust', 2)), (17, -40, ('coolant-teal', 2)), (-11, -30, ('exhaust', 1)), (11, -30, ('exhaust', 1))):
        g.set(x, y, 'space-navy', emis=col)
        g.set(x, y + 1, 'space-navy', emis=col)
    # Helix dish on the left turret (gunmetal), Union solar panels on the right (Vela-white cells)
    g.line(-17, -63, -17, -66, 'helix-gunmetal', n=norm3(-0.6, 0, 0.8))
    g.poly([(-25, -70), (-9, -70), (-12, -66), (-22, -66)], 'helix-gunmetal', n=norm3(0, -0.6, 0.8))
    g.line(-17, -70, -17, -73, 'helix-gunmetal')
    g.set(-17, -74, 'coolant-teal', emis=('coolant-teal', 4))
    g.line(17, -63, 17, -64, 'steel')
    g.line(9, -65, 25, -65, 'steel')
    for x0 in (9, 18):
        g.box(x0, -71, x0 + 6, -66, 'vela-alloy', bevel=False)
        for x in range(x0, x0 + 7, 2):
            g.offset(x, -69, -1)
    g.set(10, -72, 'industrial-ochre', emis=('industrial-ochre', 4))
    # a company banner on each side of the gate: Helix gunmetal, Union ochre band
    g.box(-14, -36, -11, -28, 'helix-gunmetal', bevel=False)
    g.set(-13, -32, 'coolant-teal', emis=('coolant-teal', 3))
    g.box(11, -36, 14, -28, 'industrial-ochre', bevel=False)
    for y in range(-36, -27, 2):
        g.set(12, y, 'space-navy', emis=('space-navy', 1))
    # cables down into the rock
    for i, (x, y) in enumerate(bresenham(16, -20, 22, -6)):
        g.set(x, y, 'steel')
        if i % 3 == 0:
            g.set(x, y, 'coolant-teal', emis=('coolant-teal', 3))
    return g


def mound(g, cx, cy, rx, ry, ramp):
    """A footing of rock heaped round a building's base, so it sits in the rock, not on it."""
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            u, v = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
            if u * u + v * v <= 1:
                g.set(x, y, ramp, norm3(u * 0.6, v * 0.9 - 0.3, 0.7), 0, None, 'rock')


def house():
    """The Leaner (Tail Field): a crooked timber house leaning one way with its chimney leaning the
    other, an overhanging upper floor, Ool shingles, frost on the eaves, copper pipes and a big gauge,
    on a chip of comet ice."""
    g = GBuf(SIZE)
    g.rock(26, [(2, 0.1, 0.9), (3, 0.07, 2.7), (5, 0.05, 1.3)], 'ice-rock',
           craters=[(10, 6, 3.5), (-8, 12, 3), (2, 18, 2)])
    for pts in ([(-18, 2), (-11, 5), (-4, 1)], [(5, 15), (13, 13)]):
        for (a, b) in zip(pts, pts[1:]):
            g.line(a[0], a[1], b[0], b[1], 'magic-violet', emis=('magic-violet', 3), part='vein')
    mound(g, 0, -23, 17, 5, 'ice-rock')
    lean = 0.16   # the house leans to the right as it rises

    def L(x, y):
        return (x + (-22 - y) * lean, y)

    def wall(x0, x1, ytop, ybot):
        """A storey of vertical boards: a lit left edge, a shaded right edge, a dark board seam every 3 px."""
        pts = [L(x0, ybot), L(x0, ytop), L(x1, ytop), L(x1, ybot)]
        g.poly(pts, 'industrial-ochre', n=(0, 0, 1))
        for y in range(int(ytop), int(ybot) + 1):
            for x in range(-30, 30):
                p = g.get(x, y)
                if not p or p[0] != 'industrial-ochre':
                    continue
                lx = x + 0.5 - (-22 - y) * lean
                if lx < x0 + 1.2:
                    g.px[(x, y)] = (p[0], norm3(-0.8, 0, 0.6), 0, None, p[4])
                elif lx > x1 - 1.2:
                    g.px[(x, y)] = (p[0], norm3(0.8, 0, 0.6), 0, None, p[4])
                elif int(lx - x0) % 3 == 0:
                    g.px[(x, y)] = (p[0], (0, 0, 1), -1, None, p[4])
    # ground floor, then an upper floor that overhangs on both sides
    wall(-12, 11, -36, -21)
    wall(-15, 14, -50, -37)
    # timber frame: sill, floor beam and eaves beam (dark rust)
    for (x0, x1, y) in ((-12, 11, -21), (-16, 15, -37), (-16, 15, -50)):
        a, b = L(x0, y), L(x1, y)
        g.line(a[0], a[1], b[0], b[1], 'ragline-rust', n=norm3(0, -0.7, 0.7))
    a, b = L(-15, -36), L(14, -36)
    g.line(a[0], a[1], b[0], b[1], 'ragline-rust', off=-1)
    # brackets under the overhang
    for xb in (-14, 13):
        a, b = L(xb, -37), L(xb - (2 if xb < 0 else -2), -33)
        g.line(a[0], a[1], b[0], b[1], 'ragline-rust')
    # roof: steep Ool shingles, lopsided (the ridge sits right of centre)
    base_l, base_r, tip = L(-19, -50), L(18, -50), L(5, -72)
    g.poly([base_l, tip, base_r], 'ool-mist', n=(0, 0, 1))
    for y in range(-74, -49):
        for x in range(-30, 30):
            p = g.get(x, y)
            if not p or p[0] != 'ool-mist':
                continue
            k = (y - tip[1]) / (base_l[1] - tip[1])
            left = x + 0.5 < tip[0]
            n = norm3(-0.75, -0.35, 0.55) if left else norm3(0.55, -0.35, 0.75)
            off = -1 if (y % 3 == 0) else 0
            if off == 0 and (x + (y // 3) * 2) % 5 == 0 and k > 0.2:
                off = -1
            g.px[(x, y)] = ('ool-mist', n, off - 1, None, 'roof')
    # dormer: a steel box with the round screen (the refit) where the old window was
    dc = L(-3, -59)
    g.box(int(dc[0]) - 4, -63, int(dc[0]) + 4, -56, 'steel', part='tech')
    g.disc(dc[0] + 0.5, -59.5, 2.6, 'coolant-teal', emis=('coolant-teal', 3), part='screen')
    g.set(int(dc[0]) - 1, -61, 'coolant-teal', emis=('coolant-teal', 4))
    # chimney on the left, leaning the other way, with a bent steel stovepipe
    g.poly([(-14, -54), (-17, -66), (-13, -67), (-10, -56)], 'belt-rock', n=norm3(-0.2, 0, 0.95))
    for y in (-58, -62):
        g.offset(-14, y, -1)
        g.offset(-13, y, -1)
    g.line(-16, -67, -18, -71, 'steel', n=norm3(-0.6, 0, 0.8))
    g.line(-18, -71, -21, -72, 'steel', n=norm3(0, -0.6, 0.8))
    # windows: warm panes in dark frames; a shutter hanging loose; the door at the foot
    for (x, y) in ((-8, -46), (6, -46), (-7, -31)):
        q = L(x, y)
        qx = int(round(q[0]))
        g.box(qx - 2, y - 3, qx + 2, y + 2, 'space-navy', bevel=False)
        for (dx, dy, t) in ((-1, -2, 2), (0, -2, 2), (-1, -1, 2), (1, -1, 1), (0, 0, 1), (-1, 1, 1), (1, 1, 1), (1, -2, 1)):
            g.set(qx + dx, y + dy, 'exhaust', emis=('exhaust', t))
    sh = L(10, -46)
    g.line(sh[0], -49, sh[0] + 2, -43, 'ragline-rust')
    dq = L(4, -22)
    g.box(int(dq[0]) - 2, -30, int(dq[0]) + 2, -22, 'ragline-rust', bevel=False)
    g.set(int(dq[0]) + 1, -26, 'klykk-brass', emis=('klykk-brass', 4))
    # frost on the eaves: pale pixels along the roof's lower edge
    for x in range(-19, 19, 3):
        q = L(x, -50)
        g.set(q[0], -51, 'ice-rock', emis=('ice-rock', 4 if x % 2 else 3), part='frost')
    # copper pipes down the side into the ice, and the big brass gauge on the ice
    for (x, y) in bresenham(-14, -34, -19, -16):
        g.set(x, y, 'industrial-ochre', n=norm3(-0.6, 0, 0.8))
        g.set(x - 1, y, 'industrial-ochre', n=norm3(0.6, 0, 0.8), off=-1)
    g.disc(-21, -15, 4.3, 'klykk-brass', part='gauge')
    g.disc(-21, -15, 2.9, 'space-navy', emis=('space-navy', 1), part='gauge')
    for k in range(6):
        a = -math.pi * 0.9 + k * math.pi * 0.36
        g.set(-21 + 2.6 * math.cos(a), -15 + 2.6 * math.sin(a), 'vela-alloy', emis=('vela-alloy', 3))
    g.line(-21, -15, -19, -17, 'hazard-red', emis=('hazard-red', 3))
    return g


DESIGNS = [
    {
        'key': 'tower', 'name': 'THE NINTH', 'where': 'GLASS SHOAL, DRIFT', 'build': tower,
        'ring': (math.radians(-28), math.radians(72)), 'seams': ((0.95, 0.4), (1.25, 2.3)),
        'orbit': [(46, 1.1, 0.3, 1.4, 'mote'), (58, 0.7, 2.0, 1.1, 'mote'), (40, 1.3, 4.1, 1.7, 'mote'),
                  (64, 0.9, 5.2, 0.8, 'belt-rock'), (52, 1.2, 1.2, 0.6, 'belt-rock')],
    },
    {
        'key': 'castle', 'name': 'THE KEEP', 'where': 'ORE CROWN, KEPLER', 'build': castle,
        'ring': (math.radians(22), math.radians(70)), 'seams': ((1.05, 1.0), (1.35, 3.0)),
        'orbit': [(50, 1.0, 0.8, 1.3, 'mote'), (62, 0.8, 3.0, 1.0, 'mote'), (44, 1.2, 5.0, 1.6, 'mote'),
                  (60, 1.1, 4.0, 0.7, 'silicate-rock')],
    },
    {
        'key': 'house', 'name': 'THE LEANER', 'where': 'TAIL FIELD, PALE', 'build': house,
        'ring': (math.radians(-10), math.radians(74)), 'seams': ((0.9, 2.2), (1.3, 0.2)),
        'orbit': [(48, 1.0, 1.5, 1.2, 'mote'), (60, 0.9, 3.5, 0.9, 'mote'), (42, 1.3, 0.2, 1.5, 'mote'),
                  (58, 0.8, 5.5, 0.6, 'ice-rock'), (66, 1.2, 2.6, 0.5, 'industrial-ochre')],
    },
]


def compose(design, gb, theta, collar=True, still=False):
    """One frame: back layer (far ring, far seams, far orbiters), the turned body, then the front."""
    size = SIZE
    c = size / 2
    ov = Overlay(size)
    a0, tilt = design['ring']
    beta = 0.0 if still else theta * 0.18
    draw_bubble(ov, c, RB, beta, seams=design['seams'])
    draw_ring(ov, c, RA, a0, tilt, Rb=RB)
    draw_orbiters(ov, c, 0.0 if still else theta, design['orbit'] if not still else [o for o in design['orbit'] if o[4] != 'mote'] + [o for o in design['orbit'] if o[4] == 'mote'])
    if collar:
        draw_collar(ov, c, RB)
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    img.alpha_composite(ov.back)
    img.alpha_composite(render_body(gb, theta, size))
    img.alpha_composite(ov.front)
    return img


# ---------------------------------------------------------------- sheets
FRAMES = [0.0, math.pi / 2, math.pi, 3 * math.pi / 2]
FRAME_LABELS = ['0 S', '15 S', '30 S', '45 S']


def design_sheet(design, kestrel):
    gb = design['build']()
    still = compose(design, gb, 0.0, still=True)
    frames = [compose(design, gb, t) for t in FRAMES]
    W = 1700
    H = 1500
    sheet = make_bg(W, H, {'tower': 11, 'castle': 23, 'house': 37}[design['key']], dust=0.01, stars=0.002)
    title = C('steel', 4)
    sub = C('steel', 2)
    ptext(sheet, f"SIGIL SANCTUM: {design['name']} ({design['where']}). WORKING NAME, CANDIDATE CONCEPT", 24, 20, title, 3)
    ptext(sheet, 'DRAWN BY SANCTUMS.PY. PALETTE ONLY, HARD PIXELS, LIGHT FROM THE UPPER LEFT. ONE TURN TAKES ABOUT 60 S. FRAMES ARE A QUARTER TURN APART.', 24, 44, sub, 2)
    # row 1: game scale (1x) beside the Kestrel
    y1 = 80
    ptext(sheet, '1X, THE GAME\'S SCALE', 24, y1, C('coolant-teal', 3), 2)
    x = 24
    yy = y1 + 20
    paste(sheet, kestrel, x, yy + SIZE // 2 - kestrel.height // 2)
    ptext(sheet, 'KESTREL', x, yy + SIZE // 2 + 30, sub, 1)
    x += 60
    paste(sheet, still, x, yy)
    ptext(sheet, 'STILL', x + 2, yy + SIZE + 4, sub, 1)
    x += SIZE + 16
    for f, lab in zip(frames, FRAME_LABELS):
        paste(sheet, f, x, yy)
        ptext(sheet, lab, x + 2, yy + SIZE + 4, sub, 1)
        x += SIZE + 8
    # row 2: the still at 3x, beside the Kestrel at 3x
    y2 = yy + SIZE + 24
    ptext(sheet, 'STILL POSE AT 3X (WHAT REDUCE MOTION HOLDS), KESTREL AT 3X FOR SIZE', 24, y2, C('coolant-teal', 3), 2)
    big = upscale(still, 3)
    paste(sheet, big, 24, y2 + 20)
    k3 = upscale(kestrel, 3)
    paste(sheet, k3, 24 + big.width + 24, y2 + 20 + big.height - k3.height - 30)
    notes_x = 24 + big.width + 24 + k3.width + 30
    for i, s in enumerate(design_notes(design['key'])):
        ptext(sheet, s, notes_x, y2 + 30 + i * 18, C('steel', 3) if not s.startswith('-') else C('steel', 2), 2)
    # row 3: four spin frames at 2x
    y3 = y2 + 20 + big.height + 24
    ptext(sheet, 'SPIN FRAMES AT 2X: THE HOUSE TURNS, THE LIGHT STAYS AT THE UPPER LEFT. THE RING AND COLLAR STAY PUT', 24, y3, C('coolant-teal', 3), 2)
    for i, f in enumerate(frames):
        b2 = upscale(f, 2)
        paste(sheet, b2, 24 + i * (b2.width + 6), y3 + 20)
        ptext(sheet, FRAME_LABELS[i], 28 + i * (b2.width + 6), y3 + 24 + b2.height, sub, 2)
    return sheet, still, frames


def design_notes(key):
    common = ['', '- BUBBLE: AN ARCSHELL THE SIZE OF A HOUSE (VIOLET,', '  OURS, ONE PRISM GLINT). FAR SEAM BROKEN, BEHIND.',
              '- GIMBAL RING: STEEL, TEAL SCALE TICKS, TWO BEARINGS', '  WITH EMITTER STONES. DOES NOT TURN.',
              '- DOCK COLLAR AT THE BOTTOM OF THE BUBBLE: TWO LAMPS.', '- MOTES AND LOOSE STONES ORBIT INSIDE. THE FAR', '  SIDE IS DARKER AND PASSES BEHIND THE ROCK.']
    if key == 'tower':
        return ['THE NINTH: A ROUND STONE TOWER, SLATE CONE,', 'THE OLD ORB STILL LIT IN THE DORMER.',
                '- REFIT: SCAFFOLD WITH TWO SCREENS, A BRASS GAUGE,', '  A MAST, CABLES INTO THE ROCK.',
                '- QUOR SPIRES GROW FROM THE GREY SHOAL ROCK,', '  HUMSTONE VEINS GLOW VIOLET.'] + common
    if key == 'castle':
        return ['THE KEEP: A LITTLE CASTLE, TWO TURRETS, A GATE.', 'BUILT ON THE LINE BOTH COMPANIES FILED ON.',
                '- HELIX DISH ON THE LEFT TURRET, UNION SOLAR', '  PANELS ON THE RIGHT, ONE BANNER EACH.',
                '- HUMSTONE CLUSTER AT THE GATE. BROWN NICKEL ROCK.'] + common
    return ['THE LEANER: A TIMBER HOUSE LEANING ONE WAY,', 'ITS CHIMNEY THE OTHER. OOL SHINGLES.',
            '- REFIT: A ROUND SCREEN FOR A WINDOW, COPPER PIPES,', '  A BIG BRASS GAUGE ON THE ICE.',
            '- FROST FERNS ON THE EAVES. A CHIP OF COMET ICE.'] + common


def scale_sheet(stills, kestrel):
    """All three at 1x beside the Kestrel and the Freeport as the game draws it (2x), then at 2x."""
    free = upscale(sprite('station.compact.freeport'), 2)
    W, H = 1340, 760
    sheet = make_bg(W, H, 41, dust=0.012, stars=0.003)
    ptext(sheet, 'SANCTUMS AT THE GAME\'S SCALE: 1X SPRITES BESIDE THE KESTREL (40 X 48) AND THE FREEPORT (DRAWN AT 2X, 208 PX)', 20, 16, C('steel', 4), 2)
    x = 20
    y = 50
    paste(sheet, kestrel, x, y + 80)
    x += 60
    for s in stills:
        paste(sheet, s, x, y)
        x += SIZE + 10
    paste(sheet, free, x + 10, y - 10)
    ptext(sheet, 'FREEPORT (STATION)', x + 40, y + free.height - 4, C('steel', 2), 1)
    ptext(sheet, 'KESTREL', 20, y + 140, C('steel', 2), 1)
    ptext(sheet, 'THE NINTH', 80 + 50, y + SIZE + 2, C('steel', 2), 1)
    ptext(sheet, 'THE KEEP', 80 + SIZE + 10 + 55, y + SIZE + 2, C('steel', 2), 1)
    ptext(sheet, 'THE LEANER', 80 + 2 * (SIZE + 10) + 50, y + SIZE + 2, C('steel', 2), 1)
    y2 = 290
    ptext(sheet, 'THE SAME AT 2X', 20, y2, C('coolant-teal', 3), 2)
    k2 = upscale(kestrel, 2)
    paste(sheet, k2, 20, y2 + 30 + SIZE - k2.height // 2)
    x = 120
    for s in stills:
        b = upscale(s, 2)
        paste(sheet, b, x, y2 + 24)
        x += b.width + 8
    return sheet


# ---------------------------------------------------------------- docking mock (phone, 844 x 390 CSS px, captured at 2x)
def bg_layer(name):
    return Image.open(f'{ROOT}/public/assets/bg/{name}').convert('RGBA')


def safe_composite(dst, src, x, y):
    x, y = int(x), int(y)
    sx0, sy0 = max(0, -x), max(0, -y)
    sx1, sy1 = min(src.width, dst.width - x), min(src.height, dst.height - y)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    dst.alpha_composite(src.crop((sx0, sy0, sx1, sy1)), (x + sx0, y + sy0))


def shoal_sky(w, h):
    img = Image.new('RGBA', (w, h), NAVY0 + (255,))
    for name, ox, oy in (('shoal-stars-far.png', 13, 40), ('shoal-static.png', 101, 77), ('shoal-stars-near.png', 57, 9)):
        src = bg_layer(name)
        for y in range(-src.height, h + src.height, src.height):
            for x in range(-src.width, w + src.width, src.width):
                safe_composite(img, src, x + ox, y + oy)
    sun = bg_layer('shoal-sun.png')
    safe_composite(img, sun, w * 0.13 - sun.width / 2, h * 0.22 - sun.height / 2)
    giant = bg_layer('shoal-ice-giant.png')
    safe_composite(img, giant, w * 0.8 - giant.width * 0.5, h * 0.03 - giant.height * 0.378)
    return img


def bar(img, x, y, segs, filled, col, empty):
    for i in range(segs):
        rect(img, x + i * 42, y, x + i * 42 + 38, y + 12, col if i < filled else empty)


def docking_mock(design, kestrel_dock):
    W, H = 844, 390
    world = shoal_sky(W, H)
    gb = design['build']()
    body = compose(design, gb, math.radians(-38))
    cx, cy = 330, 176
    safe_composite(world, body, cx - SIZE // 2, cy - SIZE // 2)
    # the Kestrel slowing into the collar (its dock pose), nose to the lock
    k = kestrel_dock
    kx, ky = cx - k.width // 2, cy + RB + 12
    # approach guide: teal dashes from the collar
    for yy in range(cy + RB + 8, cy + RB + 62, 4):
        put(world, cx - 9, yy, C('coolant-teal', 2))
        put(world, cx + 9, yy, C('coolant-teal', 2))
    safe_composite(world, k, kx, ky)
    # a small ripple on the bubble where the ship's nose meets it (the lock opening)
    for a in range(0, 360, 6):
        r = 7
        px = cx + r * math.cos(math.radians(a))
        py = cy + RB + 1 + r * 0.35 * math.sin(math.radians(a))
        if math.sin(math.radians(a)) < 0:
            put(world, px, py, C('magic-violet', 4))
    big = upscale(world, 2)
    # ---- HUD at device pixels (2x), palette colours, no anti-aliasing
    teal, teal_d = C('coolant-teal', 3), C('coolant-teal', 1)
    vio, vio_d = C('magic-violet', 3), C('magic-violet', 1)
    white = C('steel', 4)
    grey = C('steel', 2)
    # left bars: hull, arcshell, hold, speed
    for i, (col, dim, n) in enumerate(((teal, teal_d, 5), (vio, vio_d, 5), (C('industrial-ochre', 3), C('space-navy', 2), 2), (C('steel', 3), C('space-navy', 2), 1))):
        y = 40 + i * 42
        rect(big, 44, y + 2, 72, y + 26, C('space-navy', 2))
        rect(big, 48, y + 6, 68, y + 22, col)
        bar(big, 86, y + 8, 5, n, col, dim if i < 2 else C('space-navy', 2))
    utext(big, 'Arcshell 110/110', 300, 86, vio, 16)
    # sector title
    t = 'GLASS SHOAL'
    tw = utext_w(t, 24)
    utext(big, t, (1688 - tw) // 2 - 80, 110, C('steel', 3), 24)
    utext(big, 'DRIFT', (1688 - utext_w('DRIFT', 16)) // 2 - 80, 142, grey, 16)
    # objective pill (the chapter 3.2 job is still the player's active task)
    px0, px1 = 640, 1000
    round_box(big, px0, 18, px1, 84, C('space-navy', 1), C('space-navy', 3), r=30)
    rect(big, px0 + 30, 38, px0 + 54, 62, C('industrial-ochre', 3))
    utext(big, 'Take the Jackal', px0 + 70, 36, white, 24)
    # minimap and pause
    round_box(big, 1378, 16, 1558, 138, C('space-navy', 1), C('space-navy', 3), r=10)
    rnd = random.Random(5)
    for _ in range(140):
        put(big, rnd.randint(1392, 1544), rnd.randint(28, 126), rnd.choice([C('industrial-ochre', 2), C('silicate-rock', 3), C('space-navy', 3)]))
    for dx in range(-4, 5):
        for dy in range(-4, 5):
            if max(abs(dx), abs(dy)) == 4:
                put(big, 1452 + dx, 60 + dy, vio)
    rect(big, 1458, 70, 1463, 75, C('industrial-ochre', 4))
    round_box(big, 1576, 16, 1664, 104, C('space-navy', 1), C('space-navy', 3), r=10)
    rect(big, 1606, 42, 1613, 78, white)
    rect(big, 1627, 42, 1634, 78, white)
    # the target: lock brackets on the bubble, a leader line and an instrument readout (teal: tech reading magic)
    bx0, by0, bx1, by1 = (cx - RB - 8) * 2, (cy - RB - 8) * 2, (cx + RB + 8) * 2, (cy + RB + 8) * 2
    for (x, y, sx, sy) in ((bx0, by0, 1, 1), (bx1, by0, -1, 1), (bx0, by1, 1, -1), (bx1, by1, -1, -1)):
        rect(big, min(x, x + sx * 28), min(y, y + sy * 3), max(x, x + sx * 28), max(y, y + sy * 3), teal)
        rect(big, min(x, x + sx * 3), min(y, y + sy * 28), max(x, x + sx * 3), max(y, y + sy * 28), teal)
    lx0, ly0 = bx1, by0 + 60
    lx1, ly1 = 1010, 236
    line(big, lx0, ly0, lx1, ly1, teal)
    line(big, lx0, ly0 + 1, lx1, ly1 + 1, teal)
    rect(big, lx1, ly1, 1290, ly1 + 1, teal)
    rows = [('THE NINTH', white, 22, True), ('sigil sanctum', grey, 16, False), ('PERIOD   61 s', teal, 18, False),
            ('PITCH   432 Hz', teal, 18, False), ('TUNING  100.0 %', teal, 18, False), ('RANGE    120', C('steel', 3), 18, False)]
    ry = ly1 + 14
    for s, col, size, bold in rows:
        utext(big, s, lx1 + 8, ry, col, size, bold=bold)
        ry += size + 10
    # the keeper's hail as it arrives (the station hail line)
    hy = 600
    round_box(big, 980, hy, 1440, hy + 116, C('space-navy', 1), C('quor-violet', 2), r=10)
    utext(big, 'HELD-CHORD, KEEPER', 1000, hy + 12, C('quor-violet', 3), 16, bold=True)
    utext(big, 'Your hull rings low, a little flat', 1000, hy + 42, white, 18, mono=False)
    utext(big, 'at the stern. Come in. Mind the step.', 1000, hy + 70, white, 18, mono=False)
    # context button DOCK and brake
    round_box(big, 1472, 672, 1560, 760, C('space-navy', 1), C('steel', 2), r=12)
    for r in range(17, 22):
        for a in range(0, 360, 2):
            put(big, 1516 + r * math.cos(math.radians(a)), 716 + r * math.sin(math.radians(a)), C('hazard-red', 2))
    rect(big, 1502, 712, 1530, 720, white)
    round_box(big, 1576, 650, 1664, 760, C('space-navy', 1), teal, r=12)
    dw = utext_w('DOCK', 22, bold=True)
    utext(big, 'DOCK', 1620 - dw // 2, 714, teal, 22, bold=True)
    # dock icon: an open collar with an arrow going in
    rect(big, 1604, 668, 1636, 671, teal)
    rect(big, 1604, 668, 1607, 694, teal)
    rect(big, 1633, 668, 1636, 694, teal)
    rect(big, 1618, 676, 1621, 700, teal)
    line(big, 1612, 684, 1619, 676, teal)
    line(big, 1613, 684, 1620, 676, teal)
    line(big, 1627, 684, 1620, 676, teal)
    line(big, 1626, 684, 1619, 676, teal)
    # caption bar
    cap = 'MOCK: DOCKING AT THE NINTH (PHONE, LANDSCAPE). THE WORLD AT 1 SPRITE PX = 1 CSS PX, CAPTURED AT 2X. HUD AS TODAY.'
    ptext(big, cap, 20, 770 - 12, C('steel', 2), 1)
    return big


# ---------------------------------------------------------------- the sigil counter mock (docked)
def interior(w, h):
    """The tuning room inside the Ninth's tower: old stone and shelves of tied-up manuscripts, modern
    screens and a scale ring over the bench, the four sigils, the keeper, and the window where the
    stars turn past as the rock spins."""
    img = Image.new('RGBA', (w, h), C('space-navy', 0) + (255,))
    # curved stone wall: courses of belt-rock, darker toward the right (light from the upper left)
    for y in range(h):
        for x in range(w):
            u = x / w
            tone = 2 if u < 0.35 else (1 if u < 0.8 else 0)
            if y % 7 == 6 or ((x + (y // 7) * 5) % 11 == 0):
                tone = max(0, tone - 1)
            img.putpixel((x, y), C('belt-rock', tone) + (255,))
    # floor
    for y in range(int(h * 0.78), h):
        for x in range(w):
            img.putpixel((x, y), C('varkuun-slate', 1 if (x // 12 + y // 6) % 2 else 2) + (255,))
    # the round window with stars turning (a whole-pixel arc of streaks), steel rim
    wx, wy, wr = int(w * 0.66), int(h * 0.28), 34
    for y in range(-wr - 3, wr + 4):
        for x in range(-wr - 3, wr + 4):
            d = math.hypot(x, y)
            if d <= wr:
                put(img, wx + x, wy + y, C('space-navy', 0))
            elif d <= wr + 3:
                put(img, wx + x, wy + y, C('steel', 3 if (x + y) < 0 else 1))
    rnd = random.Random(12)
    for _ in range(26):
        r = rnd.uniform(4, wr - 3)
        a = rnd.uniform(0, 2 * math.pi)
        for k in range(rnd.randint(2, 6)):
            aa = a + k * 0.045
            put(img, wx + r * math.cos(aa), wy + r * math.sin(aa), C('steel', 4 - min(3, k)) if k < 3 else C('space-navy', 3))
    # gimbal ring seen through the window: a steel arc with ticks
    for a in range(200, 330):
        rr = math.radians(a)
        put(img, wx + 26 * math.cos(rr), wy + 12 * math.sin(rr) + 10, C('steel', 2))
    # shelves with manuscripts tied shut (the old poetry: dusty, string round them)
    for sy in (40, 70, 100):
        rect(img, 10, sy, 96, sy + 2, C('ragline-rust', 1))
        x = 12
        while x < 92:
            bw = rnd.randint(3, 6)
            bh = rnd.randint(14, 22)
            col = rnd.choice(['ragline-rust', 'industrial-ochre', 'varkuun-slate', 'nimbri-plume'])
            rect(img, x, sy - bh, x + bw - 1, sy - 1, C(col, 2))
            rect(img, x, sy - bh, x, sy - 1, C(col, 3))
            rect(img, x, sy - bh // 2, x + bw - 1, sy - bh // 2, C('belt-rock', 4))
            x += bw + rnd.choice([0, 0, 1])
    # a note pinned over the shelves: a hand-lettered sign (just marks, no text)
    rect(img, 30, 108, 70, 124, C('belt-rock', 4))
    for i in range(4):
        line(img, 33, 111 + i * 3, 33 + rnd.randint(18, 34), 111 + i * 3, C('belt-rock', 2))
    # screens bolted on the old stone, cables
    for (sx, sy, sw, sh) in ((116, 34, 34, 22), (156, 40, 20, 16)):
        rect(img, sx - 2, sy - 2, sx + sw + 1, sy + sh + 1, C('steel', 1))
        rect(img, sx, sy, sx + sw - 1, sy + sh - 1, C('coolant-teal', 0))
        for i in range(sw):
            v = int(sh / 2 + math.sin(i * 0.5) * sh * 0.3)
            put(img, sx + i, sy + v, C('coolant-teal', 3))
        put(img, sx + 2, sy + 2, C('coolant-teal', 4))
    line(img, 133, 58, 133, 150, C('steel', 1))
    line(img, 166, 58, 170, 150, C('steel', 1))
    # the keeper: a Quor, a faceted crystal body in its own violet, standing behind the bench
    kx, ky = int(w * 0.36), int(h * 0.42)
    by0 = int(h * 0.7) + 4
    facets = [((kx - 16, by0), (kx - 7, ky - 4), (kx, by0), 3), ((kx, by0), (kx - 7, ky - 4), (kx + 7, ky), 2),
              ((kx, by0), (kx + 7, ky), (kx + 17, by0), 1), ((kx - 7, ky - 4), (kx - 1, ky - 26), (kx + 7, ky), 4),
              ((kx - 7, ky - 4), (kx - 12, ky - 16), (kx - 1, ky - 26), 3), ((kx + 7, ky), (kx - 1, ky - 26), (kx + 10, ky - 14), 2)]
    for (a, b, cc, tone) in facets:
        xs = [a[0], b[0], cc[0]]
        ys = [a[1], b[1], cc[1]]
        for y in range(min(ys), max(ys) + 1):
            for x in range(min(xs), max(xs) + 1):
                if _inside(x + 0.5, y + 0.5, [a, b, cc]):
                    put(img, x, y, C('quor-violet', tone))
    # arms: two long facets held out over the bench, lit one, shaded one
    for (pts, tone) in (([(kx - 8, ky - 2), (kx - 5, ky + 4), (kx - 22, ky + 30), (kx - 27, ky + 27)], 3),
                        ([(kx + 8, ky + 1), (kx + 6, ky + 7), (kx + 22, ky + 32), (kx + 27, ky + 28)], 1)):
        xs = [q[0] for q in pts]
        ys = [q[1] for q in pts]
        for y in range(min(ys), max(ys) + 1):
            for x in range(min(xs), max(xs) + 1):
                if _inside(x + 0.5, y + 0.5, pts):
                    put(img, x, y, C('quor-violet', tone))
    # the light inside moves in bands (a lit band across the chest) and two pale points where a face would be
    for x in range(kx - 9, kx + 10):
        if 0 <= x < w and img.getpixel((x, ky + 12))[:3] in (C('quor-violet', 1), C('quor-violet', 2), C('quor-violet', 3)):
            put(img, x, ky + 12, C('quor-violet', 4))
    put(img, kx - 4, ky - 12, C('quor-violet', 4))
    put(img, kx + 2, ky - 12, C('quor-violet', 4))
    # a brass rack of tuning forks on the right wall, cabled to the screens
    for i in range(5):
        fx = 300 + i * 10
        fy = 150 + (i % 2) * 8
        line(img, fx, fy, fx, fy + 30 - i * 3, C('klykk-brass', 3))
        line(img, fx + 3, fy, fx + 3, fy + 30 - i * 3, C('klykk-brass', 2))
        line(img, fx, fy + 30 - i * 3, fx + 3, fy + 30 - i * 3, C('klykk-brass', 2))
        line(img, fx + 1, fy + 31 - i * 3, fx + 1, fy + 38 - i * 3, C('klykk-brass', 1))
    rect(img, 294, 146, 350, 148, C('steel', 2))
    # the bench (old oak, iron-banded) with the scale ring and four sigils in clasps
    by = int(h * 0.7)
    rect(img, 30, by, w - 30, by + 10, C('ragline-rust', 2))
    rect(img, 30, by, w - 30, by + 1, C('ragline-rust', 3))
    rect(img, 30, by + 9, w - 30, by + 10, C('ragline-rust', 0))
    for x in (60, w - 60):
        rect(img, x, by + 11, x + 4, h - 10, C('ragline-rust', 1))
    rect(img, 30, by + 4, w - 30, by + 5, C('steel', 2))
    # scale ring over the bench (tilted ellipse, far half behind, teal ticks)
    rcx, rcy, ra, rb = w // 2 + 34, by - 14, 66, 13
    for i in range(720):
        t = 2 * math.pi * i / 720
        x = rcx + ra * math.cos(t)
        y = rcy + rb * math.sin(t)
        if math.sin(t) < 0:
            if i % 2 == 0:
                put(img, x, y, C('steel', 1))
        else:
            put(img, x, y, C('steel', 3))
    for i in range(0, 360, 12):
        t = math.radians(i)
        if math.sin(t) > 0.1:
            put(img, rcx + (ra + 2) * math.cos(t), rcy + (rb + 2) * math.sin(t), C('coolant-teal', 3))
    shapes = ['hex', 'tri-bolt', 'tri-seed', 'cube']
    for k, sh in enumerate(shapes):
        sx = rcx - 48 + k * 32
        sy = by - 12
        # clasp
        rect(img, sx - 5, sy + 6, sx + 5, sy + 8, C('steel', 2))
        put(img, sx - 5, sy + 5, C('steel', 3))
        put(img, sx + 5, sy + 5, C('steel', 1))
        draw_job_shape(img, sx, sy - 2, sh, 6)
    return img


def draw_job_shape(img, cx, cy, kind, r):
    """The sigils' job shapes in violet, near edges light and far edges darker (as the HUD icons)."""
    if kind == 'hex':
        pts = [(cx + r * math.cos(math.radians(a)), cy + r * 0.8 * math.sin(math.radians(a))) for a in range(-90, 270, 60)]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            line(img, a[0], a[1], b[0], b[1], C('magic-violet', 3))
        line(img, cx - r, cy, cx + r, cy, C('magic-violet', 1), dotted=1)
        put(img, pts[5][0], pts[5][1], C('magic-prism', 1))
    elif kind.startswith('tri'):
        a, b, c2 = (cx, cy - r), (cx - r, cy + r * 0.8), (cx + r, cy + r * 0.8)
        line(img, b[0], b[1], cx + 1, cy + 1, C('magic-violet', 1), dotted=1)
        line(img, a[0], a[1], b[0], b[1], C('magic-violet', 4))
        line(img, a[0], a[1], c2[0], c2[1], C('magic-violet', 3))
        line(img, b[0], b[1], c2[0], c2[1], C('magic-violet', 2))
        if kind == 'tri-bolt':
            line(img, cx - 1, cy - 2, cx + 1, cy + 1, C('magic-violet', 5))
            line(img, cx + 1, cy + 1, cx - 1, cy + 3, C('magic-violet', 5))
        else:
            put(img, cx, cy + 1, C('magic-violet', 5))
            put(img, cx + 1, cy + 1, C('magic-violet', 4))
        put(img, a[0], a[1], C('magic-prism', 1))
    else:
        s = r - 1
        line(img, cx - s + 3, cy - s - 3, cx + s + 3, cy - s - 3, C('magic-violet', 2))
        line(img, cx + s + 3, cy - s - 3, cx + s + 3, cy + s - 3, C('magic-violet', 2))
        line(img, cx - s + 3, cy - s - 3, cx - s, cy - s, C('magic-violet', 3))
        line(img, cx + s + 3, cy - s - 3, cx + s, cy - s, C('magic-violet', 3))
        line(img, cx + s + 3, cy + s - 3, cx + s, cy + s, C('magic-violet', 2))
        frame_rect(img, cx - s, cy - s, cx + s, cy + s, C('magic-violet', 4))
        put(img, cx - s, cy - s, C('magic-prism', 1))


def shop_mock():
    W, H = 1688, 780
    img = Image.new('RGBA', (W, H), C('space-navy', 0) + (255,))
    ochre, ochre_d = C('industrial-ochre', 3), C('industrial-ochre', 1)
    white, grey = C('steel', 4), C('steel', 2)
    teal = C('coolant-teal', 3)
    vio = C('magic-violet', 3)
    # monitor frame and header (the station sheet, as today)
    round_box(img, 8, 8, W - 9, H - 9, None, C('steel', 1), r=26)
    rect(img, 20, 120, W - 21, 121, ochre_d)
    utext(img, 'The Ninth', 80, 50, C('industrial-ochre', 4), 30, bold=True)
    utext(img, 'sigil sanctum  ·  keeper Held-Chord', 300, 60, grey, 18)
    for r in range(8, 12):
        for a in range(0, 360, 3):
            put(img, 50 + r * math.cos(math.radians(a)), 68 + r * math.sin(math.radians(a)), vio)
    round_box(img, 1486, 40, 1652, 98, C('space-navy', 1), ochre_d, r=26)
    utext(img, '20,000', 1550, 54, white, 22)
    rect(img, 1510, 58, 1532, 80, C('industrial-ochre', 3))
    # left: the tuning room, drawn at 1x and shown at 2x
    room = upscale(interior(370, 270), 2)
    safe_composite(img, room, 20, 122)
    rect(img, 760, 122, 761, 662, ochre_d)
    # instrument readout over the room (teal): the house's own reading
    rect(img, 588, 300, 748, 382, C('space-navy', 0))
    frame_rect(img, 588, 300, 748, 382, teal)
    utext(img, 'PERIOD  61 s', 598, 308, teal, 16)
    utext(img, 'PITCH  432 Hz', 598, 332, teal, 16)
    utext(img, 'TUNING 100.0%', 598, 356, teal, 16)
    line(img, 588, 300, 556, 268, teal)
    line(img, 589, 300, 557, 268, teal)
    # the keeper's line, in a strip over the room
    round_box(img, 40, 556, 744, 650, C('space-navy', 1), C('quor-violet', 2), r=10)
    utext(img, 'HELD-CHORD', 60, 566, C('quor-violet', 3), 16, bold=True)
    utext(img, 'All four stones are at pitch. The arc stone sits a clean fourth', 60, 592, white, 18, mono=False)
    utext(img, 'above your hull. Most humans cannot hear that. Most buy it anyway.', 60, 618, white, 18, mono=False)
    # middle: the sigils, with the existing prices
    utext(img, 'SIGIL-1  ·  socket, empty', 790, 140, grey, 18)
    items = [('Ripple ward', '2,600', 'hex'), ('Arc chain', '2,400', 'tri-bolt'), ('Sunseed', '3,200', 'tri-seed'), ('Fold', '2,000', 'cube')]
    for i, (name, price, shape) in enumerate(items):
        y = 190 + i * 104
        sel = i == 1
        if sel:
            round_box(img, 780, y - 16, 1190, y + 70, C('industrial-ochre', 0), ochre, r=10)
        icon = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
        draw_job_shape(icon, 12, 13, shape, 8)
        safe_composite(img, upscale(icon, 2), 800, y - 2)
        utext(img, name, 870, y + 8, C('industrial-ochre', 4) if sel else white, 26)
        utext(img, price, 1100, y + 12, C('industrial-ochre', 4) if sel else grey, 20)
    # right: the selected sigil (the game's own text and numbers for Arc chain)
    x0 = 1214
    rect(img, x0 - 10, 122, x0 - 9, 662, ochre_d)
    utext(img, 'Arc chain', x0 + 10, 140, white, 28, bold=True)
    utext(img, 'spell  ·  2,400 Cr', x0 + 10, 182, grey, 18)
    desc = ['Ion lightning at your lock, or', 'the nearest hostile ahead,', 'then up to 3 jumps to ships', 'or missiles nearby, 30% weaker',
            'each time. Costs 20% of the', 'Arcshell.']
    for i, s in enumerate(desc):
        utext(img, s, x0 + 10, 230 + i * 30, white, 20, mono=False)
    utext(img, '20% Arcshell a cast  ·  7 s', x0 + 10, 430, vio, 18)
    utext(img, 'stocked here: the Ninth only', x0 + 10, 460, grey, 16)
    round_box(img, x0 + 10, 560, 1640, 640, C('industrial-ochre', 0), ochre, r=12)
    utext(img, 'Buy & fit  ·  -2,400', x0 + 60, 586, C('industrial-ochre', 4), 24)
    # bottom tabs: the sanctum keeps three
    rect(img, 20, 662, W - 21, 663, ochre_d)
    tabs = [('Sigils', True), ('Keeper', False), ('Undock', False)]
    for i, (name, sel) in enumerate(tabs):
        tx = 260 + i * 560
        col = C('industrial-ochre', 4) if sel else grey
        tw = utext_w(name, 22)
        utext(img, name, tx - tw // 2, 716, col, 22)
        icon = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
        if i == 0:
            draw_job_shape(icon, 8, 9, 'hex', 6)
        elif i == 1:
            for (a, b, cc, tone) in (((3, 15), (8, 2), (13, 15), 2),):
                for y in range(16):
                    for x in range(16):
                        if _inside(x + 0.5, y + 0.5, [a, b, cc]):
                            put(icon, x, y, C('quor-violet', 3 if x < 8 else 2))
        else:
            rect(icon, 2, 2, 3, 13, grey)
            rect(icon, 2, 2, 9, 3, grey)
            rect(icon, 2, 12, 9, 13, grey)
            line(icon, 7, 8, 14, 8, teal)
            line(icon, 11, 5, 14, 8, teal)
            line(icon, 11, 11, 14, 8, teal)
        safe_composite(img, upscale(icon, 2), tx - 16, 674)
        if sel:
            rect(img, tx - 80, 754, tx + 80, 757, C('industrial-ochre', 4))
    ptext(img, 'MOCK: BUYING A SIGIL AT THE NINTH. ROOM DRAWN AT 1X, SHOWN AT 2X. PRICES AND TEXT FROM CONTENT/SIGILS.JSON (SHIELD READ AS ARCSHELL).', 24, H - 16, grey, 1)
    return img


# ---------------------------------------------------------------- checks and main
def check_palette(img, name):
    bad = set()
    for px in img.convert('RGBA').get_flattened_data() if hasattr(img, 'get_flattened_data') else img.convert('RGBA').getdata():
        if px[3] == 0:
            continue
        if px[3] != 255:
            bad.add(('alpha', px[3]))
        elif px[:3] not in ALLOWED:
            bad.add(px[:3])
    if bad:
        raise SystemExit(f'{name}: colours outside the palette or soft alpha: {sorted(bad)[:8]}')


def main():
    os.makedirs(OUT, exist_ok=True)
    kestrel = sprite('ship.kestrel.base')
    kdock = ATLAS.crop(_frame('ship.kestrel.base@dock-1')) if 'ship.kestrel.base@dock-1' in SPRITES else kestrel
    stills = []
    for d in DESIGNS:
        sheet, still, frames = design_sheet(d, kestrel)
        check_palette(sheet, d['key'])
        sheet.convert('RGB').save(f"{OUT}/sanctum-{d['key']}.png")
        still.save(f"{OUT}/sanctum-{d['key']}-1x.png")
        strip = Image.new('RGBA', (SIZE * 5 + 8 * 4, SIZE), (0, 0, 0, 0))
        paste(strip, still, 0, 0)
        for i, f in enumerate(frames):
            paste(strip, f, (i + 1) * (SIZE + 8), 0)
        strip.save(f"{OUT}/sanctum-{d['key']}-frames-1x.png")
        stills.append(still)
    sc = scale_sheet(stills, kestrel)
    check_palette(sc, 'scale')
    sc.convert('RGB').save(f'{OUT}/sanctum-scale.png')
    dm = docking_mock(DESIGNS[0], kdock)
    check_palette(dm, 'docking')
    dm.convert('RGB').save(f'{OUT}/sanctum-docking-mock.png')
    sm = shop_mock()
    check_palette(sm, 'shop')
    sm.convert('RGB').save(f'{OUT}/sanctum-shop-mock.png')
    print('wrote', OUT)


def _frame(key):
    f = SPRITES[key]['frame']
    return (f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h'])


if __name__ == '__main__':
    main()
