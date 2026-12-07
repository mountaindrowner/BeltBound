"""Alien magic concept sheets (design proposal, candidate; not game code).

Draws each alien people's magic on its landmark hull (the Tessel on the Osprey) as a
still pose, four frames of its loop and a scanned pose with human instruments, plus a
"human measured magic vs alien" comparison, a 1x overview and the alien-built hulls humans fly
(today's R2 stones vs the proposal). Palette tones only (art/style/palette.json),
whole pixels, hard alpha, light from the upper left, far parts darker and behind
(art/style/depth-and-shapes.md).

Needs the compiled sprites: run `npm run art:compile` first (read-only use of
public/assets). Offline and deterministic.

    python3 -I docs/design/magitech/alien-magic/alien_magic.py <repo root> <out dir>
"""
import json
import math
import random
import sys
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'docs/design/magitech/alien-magic'

PAL = {k: [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in v]
       for k, v in json.load(open(f'{ROOT}/art/style/palette.json'))['ramps'].items()}


def C(ramp, i):
    r = PAL[ramp]
    return r[max(0, min(len(r) - 1, i))]


NAVY0 = C('space-navy', 0)
SPRITES = json.load(open(f'{ROOT}/public/assets/sprites.json'))['frames']
ATLAS = Image.open(f'{ROOT}/public/assets/sprites.png').convert('RGBA')


def sprite(key):
    f = SPRITES[key]['frame']
    return ATLAS.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


# ---------------------------------------------------------------- pixel font (3x5)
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
    '#': '101111101111101', '*': '000101010101000', ';': '000010000010100',
}


def text(img, s, x, y, col, scale=1):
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


def text_w(s, scale=1):
    return len(s) * 4 * scale - scale


# ---------------------------------------------------------------- layers
class Layer:
    def __init__(self, w, h):
        self.img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        self.w, self.h = w, h

    def put(self, x, y, col):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.img.putpixel((x, y), col + (255,))

    def get(self, x, y):
        return self.img.getpixel((x, y)) if 0 <= x < self.w and 0 <= y < self.h else (0, 0, 0, 0)

    def line(self, x0, y0, x1, y1, col, dotted=0, phase=0):
        for i, (x, y) in enumerate(bresenham(x0, y0, x1, y1)):
            if dotted and (i + phase) % (dotted + 1):
                continue
            self.put(x, y, col)

    def rect(self, x0, y0, x1, y1, col):
        x0, y0, x1, y1 = (int(round(v)) for v in (x0, y0, x1, y1))
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                self.put(x, y, col)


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


class Ctx:
    """One frame being drawn: background, hull copy, back/front/ui layers and the hull mask."""

    def __init__(self, hull, m, seed, dust, stars):
        self.hw, self.hh = hull.size
        self.m = m
        self.w, self.h = self.hw + 2 * m, self.hh + 2 * m
        self.bg = make_bg(self.w, self.h, seed, dust, stars)
        self.hull = hull.copy()
        self.back, self.front, self.ui = Layer(self.w, self.h), Layer(self.w, self.h), Layer(self.w, self.h)
        self.post = []
        self.alpha = [[hull.getpixel((x, y))[3] > 0 for y in range(self.hh)] for x in range(self.hw)]

    def P(self, x, y):
        """Hull coordinates to canvas coordinates."""
        return x + self.m, y + self.m

    def inside(self, cx, cy):
        x, y = int(round(cx)) - self.m, int(round(cy)) - self.m
        return 0 <= x < self.hw and 0 <= y < self.hh and self.alpha[x][y]

    def outline(self):
        pts = []
        for x in range(self.hw):
            for y in range(self.hh):
                if self.alpha[x][y] and any(
                        not (0 <= x + dx < self.hw and 0 <= y + dy < self.hh and self.alpha[x + dx][y + dy])
                        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    pts.append((x, y))
        return pts

    def compose(self):
        img = self.bg.copy()
        img.alpha_composite(self.back.img)
        img.alpha_composite(self.hull, (self.m, self.m))
        img.alpha_composite(self.front.img)
        for hook in self.post:
            img = hook(img)
        return img


# ---------------------------------------------------------------- instruments (human UI tones: teal and white)
UI = C('coolant-teal', 3)
UI_HI = C('steel', 4)
UI_DIM = C('coolant-teal', 1)
UI_BAD = C('industrial-ochre', 3)


def bracket(L, x0, y0, x1, y1, col=UI, arm=3):
    for (cx, cy, sx, sy) in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
        L.line(cx, cy, cx + sx * arm, cy, col)
        L.line(cx, cy, cx, cy + sy * arm, col)


def readout(L, x, y, lines, col=UI_HI, frame=UI_DIM, cols=None):
    w = max(text_w(s) for s in lines) + 4
    h = len(lines) * 6 + 3
    x = int(max(0, min(L.w - 1 - w, x)))
    y = int(max(0, min(L.h - 1 - h, y)))
    L.rect(x, y, x + w, y + h, NAVY0)
    L.line(x, y, x + w, y, frame)
    L.line(x, y + h, x + w, y + h, frame)
    L.line(x, y, x, y + h, frame)
    L.line(x + w, y, x + w, y + h, frame)
    for i, s in enumerate(lines):
        text(L.img, s, x + 2, y + 2 + i * 6, (cols[i] if cols else col))
    return w, h


def leader(L, x0, y0, x1, y1, col=UI):
    L.line(x0, y0, x1, y1, col, dotted=1)
    L.put(x0, y0, UI_HI)


def scale_ring(L, cx, cy, rx, ry, ticks=16, stop=None, col=UI, dim=UI_DIM):
    """A thin instrument ring with tick marks; `stop` (0..1 of the turn) ends the ticks there."""
    n = int(2 * math.pi * max(rx, ry))
    for i in range(n):
        a = 2 * math.pi * i / n
        if stop is not None and a / (2 * math.pi) > stop:
            if i % 3 == 0:
                L.put(cx + rx * math.cos(a), cy + ry * math.sin(a), dim)
            continue
        L.put(cx + rx * math.cos(a), cy + ry * math.sin(a), col if math.sin(a) >= 0 else dim)
    for k in range(ticks):
        a = 2 * math.pi * k / ticks
        if stop is not None and a / (2 * math.pi) > stop:
            continue
        L.put(cx + (rx + 1) * math.cos(a), cy + (ry + 1) * math.sin(a), col)
        if k % 4 == 0:
            L.put(cx + (rx + 2) * math.cos(a), cy + (ry + 2) * math.sin(a), col)


# ---------------------------------------------------------------- the peoples
class People:
    key = ''
    name = ''
    hull = ''
    title = ''
    margin = 24
    seed = 1
    dust = 0.02
    stars = 0.006
    still_t = 0.6

    def draw(self, c, t, still):
        raise NotImplementedError

    def scan(self, c):
        pass


# ---- Klykk: the ledger. Magic is owed, counted in threes, and the whole ship always sums to zero.
class Klykk(People):
    key, name, hull, title, margin, seed = 'klykk', 'KLYKK', 'klykk.vow', 'THE LEDGER: POWER IS OWED, IN THREES, AND SUMS TO ZERO', 20, 11
    rods = [((33, 7), (33, 23)), ((13, 26), (0, 37)), ((39, 26), (52, 37))]
    # states per frame: beads per rod (+ lit, - owed); every state sums to zero
    states = [(2, -1, -1), (2, -2, 0), (-1, -1, 2), (0, 1, -1)]
    streaks = [None, (2, 1), (0, 2), (1, 0)]  # a debt moving from rod a to rod b this frame
    still_state = (1, -2, 1)
    core = (26, 27)

    def bead(self, L, x, y, lit):
        if lit:
            # a lit bead: a small brass diamond, lit from the upper left
            for dx in range(-2, 3):
                for dy in range(-2, 3):
                    d = abs(dx) + abs(dy)
                    if d <= 2:
                        tone = 4 if (dx + dy < 0) else (3 if dx + dy == 0 else 2)
                        L.put(x + dx, y + dy, C('klykk-brass', tone))
            L.put(x - 1, y - 1, C('klykk-brass', 4))
            L.put(x + 1, y + 1, C('klykk-brass', 1))
        else:
            # an owed bead: the same diamond, hollow and dark, a hole in the ledger
            for dx in range(-2, 3):
                for dy in range(-2, 3):
                    d = abs(dx) + abs(dy)
                    if d == 2:
                        L.put(x + dx, y + dy, C('klykk-brass', 3 if dx + dy < 0 else 2))
                    elif d < 2:
                        L.put(x + dx, y + dy, NAVY0)

    def rod_pts(self, c, i):
        (x0, y0), (x1, y1) = self.rods[i]
        a, b = c.P(x0, y0), c.P(x1, y1)
        return a, b, [(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f) for f in (0.15, 0.5, 0.85)]

    def draw(self, c, t, still):
        f = int(t * 4) % 4
        state = self.still_state if still else self.states[f]
        for i in range(3):
            a, b, slots = self.rod_pts(c, i)
            c.back.line(a[0], a[1], b[0], b[1], C('klykk-brass', 2), dotted=1)
            c.back.put(*a, C('klykk-brass', 3))
            c.back.put(*b, C('klykk-brass', 3))
            n = state[i]
            for k, (x, y) in enumerate(slots):
                if k < abs(n):
                    self.bead(c.front, x, y, n > 0)
        if not still and self.streaks[f]:
            ia, ib = self.streaks[f]
            pa, pb = self.rod_pts(c, ia)[2][1], self.rod_pts(c, ib)[2][1]
            # a debt moves by a crooked three-legged route, never straight
            mx, my = (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2
            k1 = (mx + (pa[1] - pb[1]) * 0.35, my - (pa[0] - pb[0]) * 0.35 - 6)
            k2 = (mx - (pa[1] - pb[1]) * 0.15 + 4, my + 2)
            pts = [pa, k1, k2, pb]
            for j in range(3):
                c.front.line(*pts[j], *pts[j + 1], C('klykk-brass', 3), dotted=1, phase=j)
            c.front.put(*pb, C('klykk-brass', 4))
        # the core lamp beats in thirds
        if self.core and not still and f % 3 == 0:
            c.front.put(*c.P(*self.core), C('klykk-brass', 4))

    def scan(self, c):
        st = self.still_state
        labels = []
        for i in range(3):
            a, b, slots = self.rod_pts(c, i)
            labels.append((slots[1], f'{st[i]:+d}'))
        # small value tags by each rod
        (x, y), s = labels[0]
        c.ui.rect(x + 3, y - 3, x + 3 + text_w(s) + 1, y + 3, NAVY0)
        text(c.ui.img, s, int(x) + 4, int(y) - 2, UI_HI)
        (x, y), s = labels[1]
        text(c.ui.img, s, int(x) - 16, int(y) - 8, UI_HI)
        (x, y), s = labels[2]
        text(c.ui.img, s, int(x) + 4, int(y) - 8, UI_HI)
        for (x, y), _ in labels:
            bracket(c.ui, x - 3, y - 3, x + 3, y + 3, UI, 1)
        readout(c.ui, 1, c.h - 15, ['TUNING SUM 0%', 'OWED 2'], cols=[UI_HI, UI_BAD])


# ---- Glubbi: the tank remembers. Bubbles bud off the tanks, each holding a memory; when one bursts,
#      the ship it remembered is there again for a moment.
class Glubbi(People):
    key, name, hull, title, margin, seed = 'glubbi', 'GLUBBI', 'glubbi.bloom', 'THE TANK REMEMBERS: BUBBLES OF MEMORY, AND A SHIP THAT WAS', 24, 12
    still_t = 0.45
    buds = ((31, 3, 1.0, -0.9, 0.0), (4, 27, -1.0, -0.2, 0.5))
    echo_off = (-11, 9)

    def bubble(self, L, x, y, r, memory=True):
        x, y = int(round(x)), int(round(y))
        for a in range(0, 360, 6):
            px = x + round(r * math.cos(math.radians(a)))
            py = y + round(r * math.sin(math.radians(a)))
            L.put(px, py, C('coolant-teal', 2) if (a > 200 and a < 340) else C('coolant-teal', 3))
        for dx in range(-r + 1, r):
            for dy in range(-r + 1, r):
                if dx * dx + dy * dy < (r - 0.6) ** 2:
                    L.put(x + dx, y + dy, C('coolant-teal', 0))
        L.put(x - r + 1, y - r + 2, C('coolant-teal', 4))
        if memory and r >= 3:
            # a tiny remembered ship: nose, wings, engine glow
            L.put(x, y - 1, C('vela-alloy', 4))
            L.put(x - 1, y, C('vela-alloy', 3))
            L.put(x, y, C('vela-alloy', 4))
            L.put(x + 1, y, C('vela-alloy', 3))
            L.put(x, y + 1, C('exhaust', 2))

    def echo(self, c, dx, dy, tone, every):
        for i, (x, y) in enumerate(c.outline()):
            if i % every == 0:
                px, py = c.P(x + dx, y + dy)
                if not c.inside(px, py):
                    c.back.put(px, py, C('coolant-teal', tone))

    def draw(self, c, t, still):
        # bubble 1 from the top tank, bubble 2 from the left tank, half a loop apart
        for (ox, oy, vx, vy, ph) in self.buds:
            p = (t + ph) % 1.0
            sx, sy = c.P(ox, oy)
            if p < 0.25:
                # budding: a small dome swelling out of the tank skin
                self.bubble(c.front, sx + vx * 2, sy + vy * 2, 2, memory=False)
            elif p < 0.75:
                d = 4 + (p - 0.25) * 30
                self.bubble(c.front, sx + vx * d, sy + vy * d, 3 if p < 0.5 else 4)
            else:
                d = 4 + 0.5 * 30
                bx, by = sx + vx * d, sy + vy * d
                for k in range(7):
                    a = k * 2 * math.pi / 7 + 0.4
                    dx, dy = bx + 6 * math.cos(a), by + 6 * math.sin(a)
                    c.front.put(dx, dy, C('coolant-teal', 4))
                    c.front.put(dx + 1, dy, C('coolant-teal', 3))
                    c.front.put(dx, dy + 1, C('coolant-teal', 2))
        # the echo: the ship as it was, offset behind and to the left, strongest just after a burst
        p1 = t % 1.0
        if still:
            self.echo(c, *self.echo_off, 1, 3)
        elif p1 >= 0.75:
            self.echo(c, *self.echo_off, 3, 1)
        elif p1 < 0.25:
            self.echo(c, *self.echo_off, 1, 2)

    def scan(self, c):
        bx, by = c.P(31 + 12, 3 - 11)
        bracket(c.ui, bx - 5, by - 5, bx + 5, by + 5, UI, 2)
        leader(c.ui, bx - 5, by - 3, 46, 6)
        readout(c.ui, 1, 1, ['PITCH 220HZ', 'READ AT -4S'], cols=[UI_HI, UI_BAD])


# ---- Varkuun: the record. Power lives in the scars on the plates, lit in the order they were earned.
class Varkuun(People):
    key, name, hull, title, margin, seed = 'varkuun', 'VARKUUN', 'varkuun.palisade', 'THE RECORD: SCARS HOLD THE POWER, LIT IN THE ORDER THEY WERE EARNED', 18, 13
    still_t = 0.99

    def scars(self, c):
        if hasattr(self, '_scars'):
            return self._scars
        rnd = random.Random(7)
        seeds = [(14, 22), (50, 26), (24, 40), (44, 46), (12, 56), (34, 30), (54, 60), (30, 64)]
        out = []
        for (x, y) in seeds:
            pts = [(x, y)]
            ang = rnd.uniform(0, math.pi)
            for _ in range(rnd.randint(5, 8)):
                ang += rnd.uniform(-1.3, 1.3)
                nx, ny = pts[-1][0] + round(math.cos(ang) * 2.4), pts[-1][1] + round(math.sin(ang) * 2.4)
                if not c.alpha[max(0, min(c.hw - 1, nx))][max(0, min(c.hh - 1, ny))]:
                    break
                pts.append((nx, ny))
            line = []
            for a, b in zip(pts, pts[1:]):
                for p in bresenham(*a, *b):
                    if not line or line[-1] != p:
                        line.append(p)
            out.append(line)
        self._scars = out
        return out

    def draw(self, c, t, still):
        scars = self.scars(c)
        n = len(scars)
        lit = n if still else 2 + int(t * 4) * 2
        for i, pts in enumerate(scars):
            if i >= lit:
                core, edge = C('varkuun-slate', 0), None
            elif i == lit - 1 and not still:
                core, edge = C('industrial-ochre', 4), C('industrial-ochre', 2)
            elif i >= lit - 3:
                core, edge = C('industrial-ochre', 3), C('industrial-ochre', 1)
            else:
                core, edge = C('industrial-ochre', 2), C('ragline-rust', 1)
            for (x, y) in pts:
                px, py = c.P(x, y)
                # a carved scar: the cut's upper-left lip in shadow, its glow inside, the lower-right lip catching light
                c.front.put(px - 1, py, C('varkuun-slate', 0))
                if edge:
                    c.front.put(px + 1, py, edge)
            for (x, y) in pts:
                px, py = c.P(x, y)
                c.front.put(px, py, core)
        if not still:
            # the newest deed glows hottest and sheds flakes of plate that hang off the hull
            pts = scars[min(lit, n) - 1]
            hx, hy = c.P(*pts[len(pts) // 2])
            c.front.put(hx, hy, C('industrial-ochre', 4))
            for k, (dx, dy) in enumerate(((-12, -7), (10, -9), (13, 3))):
                if int(t * 4) >= k:
                    px, py = hx + dx - k, hy + dy - k
                    if not c.inside(px, py) and not c.inside(px + 2, py + 1):
                        c.front.rect(px, py, px + 2, py + 1, C('varkuun-slate', 2))
                        c.front.put(px, py, C('varkuun-slate', 4))
                        c.front.put(px + 2, py + 1, C('industrial-ochre', 3))

    def scan(self, c):
        x0, y0 = c.P(8, 18)
        x1, y1 = c.P(58, 68)
        bracket(c.ui, x0, y0, x1, y1, UI_BAD, 4)
        leader(c.ui, x1, y0 + 4, c.w - 4, 8)
        readout(c.ui, c.w - 56, 1, ['READS AS ORE', 'HUMSTONE 40CR'], cols=[UI_BAD, UI_HI])


# ---- Ool: the held breath. Around an Ool ship time thickens: drifting motes stop, frost grows off the ribbons.
class Ool(People):
    key, name, hull, title, margin, seed = 'ool', 'OOL', 'ool.jellyjar', 'THE HELD BREATH: NEAR THE SHIP TIME THICKENS, DRIFT SLOWS AND FREEZES', 22, 14
    still_t = 0.5
    FX, FY, RX, RY = 31, 46, 44, 52

    def tips(self, c):
        res = []
        for x in range(c.hw):
            ys = [y for y in range(c.hh) if c.alpha[x][y]]
            if ys and max(ys) > c.hh * 0.8:
                res.append((x, max(ys)))
        best = []
        for x, y in res:
            if all(abs(x - bx) >= 4 for bx, by in best):
                cand = [(xx, yy) for xx, yy in res if abs(xx - x) < 4]
                best.append(max(cand, key=lambda p: p[1]))
        return best

    def fern(self, L, x, y, length, rnd_seed):
        """Frost that grows like a fern: a wandering stem with lopsided side shoots, never a hexagon."""
        rnd = random.Random(rnd_seed)
        drift = 0
        for k in range(1, length + 1):
            if rnd.random() < 0.3:
                drift += rnd.choice((-1, 1))
            L.put(x + drift, y + k, C('ice-rock', 4) if k == length else C('ice-rock', 3))
            if k > 1 and rnd.random() < 0.6:
                side = rnd.choice((-1, 1))
                for b in range(1, rnd.randint(1, 3) + 1):
                    L.put(x + drift + side * b, y + k - (b // 2), C('ice-rock', 2))

    def draw(self, c, t, still):
        rnd = random.Random(5)
        fx, fy = c.P(self.FX, self.FY)
        ph = 0 if still else t * 24
        # drift motes: full streaks far out; nearer the ship they slow, shorten, cool to ice and stop
        for i in range(110):
            mx, my = rnd.uniform(0, c.w), rnd.uniform(0, c.h)
            d0 = math.hypot((mx - fx) / self.RX, (my - fy) / self.RY)
            s = max(0.0, min(1.0, (d0 - 0.45) / 0.55))
            x, y = mx - ph * 0.6 * s, my + ph * s
            if s >= 1:
                x, y = x % c.w, y % c.h
            if c.inside(x, y):
                continue
            ln = round(4 * s)
            if ln == 0:
                c.back.put(x, y, C('ice-rock', 4 if i % 3 == 0 else 3))
            else:
                ramp = 'ool-mist' if s > 0.6 else 'ice-rock'
                c.back.line(x, y, x + round(ln * 0.6), y - ln, C(ramp, 1))
                c.back.put(x, y, C(ramp, 3))
        # frost ferns grow off the ribbon tips; on the last frame some break off and hang where they were
        f = int(t * 4)
        for j, (x, y) in enumerate(self.tips(c)):
            px, py = c.P(x, y)
            if still:
                self.fern(c.front, px, py, 7 + (j % 3), 100 + j)
            elif f == 3 and j % 2 == 0:
                self.fern(c.front, px, py + 5, 9 + (j % 3), 100 + j)
            else:
                self.fern(c.front, px, py, 2 + f * 3 + (j % 3), 100 + j)
        # the breath: a thin shell round the big sac, one pixel out on the in-breath
        d = 1 if still else (0, 1, 2, 1)[f]
        cx, cy = c.P(31, 15)
        for a in range(0, 360, 3):
            r = math.radians(a)
            x, y = cx + (19 + d) * math.cos(r), cy + (17 + d) * math.sin(r)
            if math.sin(r) < -0.05:
                if a % 6 == 0:
                    c.back.put(x, y, C('ool-mist', 2))
            elif not c.inside(x, y):
                c.front.put(x, y, C('ool-mist', 4))

    def scan(self, c):
        cx, cy = c.P(self.FX, self.FY)
        for a in range(0, 360, 5):
            r = math.radians(a)
            c.ui.put(cx + self.RX * 0.45 * math.cos(r), cy + self.RY * 0.45 * math.sin(r), UI if math.sin(r) >= 0 else UI_DIM)
        leader(c.ui, cx + 16, cy - 18, c.w - 30, 10)
        readout(c.ui, c.w - 52, 1, ['PITCH 0.002HZ', 'PERIOD 3 DAYS'], cols=[UI_HI, UI_BAD])


# ---- Nimbri: the unfinished song. A flock of notes circles the ship on the line of its melody;
#      one note is always missing, and the answer comes from somewhere else.
class Nimbri(People):
    key, name, hull, title, margin, seed = 'nimbri', 'NIMBRI', 'nimbri.rookery', 'THE UNFINISHED SONG: A FLOCK OF NOTES ON THE LINE OF A TUNE, ONE ALWAYS MISSING', 30, 15
    melody = [0, 3, 5, 2, 6, 4, 1, 3, 5, 7, 4, 2]
    gap = 9
    still_t = 0.1
    CX, CY, RX, RY = 31, 27, 45, 23

    def at(self, c, u, t):
        """A point on the tune line: u counts notes round the ring (fractional between notes)."""
        cx, cy = c.P(self.CX, self.CY)
        n = len(self.melody)
        i0, fr = int(math.floor(u)) % n, u - math.floor(u)
        m = self.melody[i0] * (1 - fr) + self.melody[(i0 + 1) % n] * fr
        a = 2 * math.pi * u / n + t * 2 * math.pi / n + 0.3
        x = cx + (self.RX + m * 1.2) * math.cos(a)
        y = cy + (self.RY + m * 0.6) * math.sin(a) - m * 1.6
        return x, y, math.sin(a), a

    def note_pts(self, c, t):
        return [self.at(c, i, t) for i in range(len(self.melody))]

    def draw(self, c, t, still):
        pts = self.note_pts(c, t)
        n = len(pts)
        # the line of the tune rises and falls between the notes, but never across the missing one
        for i in range(n):
            j = (i + 1) % n
            if self.gap in (i, j):
                continue
            for k in range(1, 12, 2):
                x, y, z, _ = self.at(c, i + k / 12, t)
                if z < 0:
                    c.back.put(x, y, C('nimbri-plume', 1))
                elif not c.inside(x, y):
                    c.front.put(x, y, C('nimbri-plume', 3))
        for i, (x, y, z, a) in enumerate(pts):
            if i == self.gap:
                continue
            tx, ty = -math.sin(a), math.cos(a)  # tail points back along the flight
            if z < 0:
                c.back.put(x, y, C('nimbri-plume', 3))
                c.back.put(x - tx, y - ty, C('nimbri-plume', 1))
            else:
                # a note with a feather tail: bright head lit from the upper left
                c.front.rect(x - 1, y - 1, x + 1, y + 1, C('nimbri-plume', 3))
                c.front.put(x - 1, y - 1, C('nimbri-plume', 4))
                c.front.put(x, y - 1, C('nimbri-plume', 4))
                c.front.put(x - 1, y, C('nimbri-plume', 4))
                c.front.put(x + 1, y + 1, C('nimbri-plume', 1))
                c.front.put(x - 2 * tx, y - 2 * ty, C('nimbri-plume', 2))
                c.front.put(x - 3 * tx, y - 3 * ty, C('nimbri-plume', 1))
        # the empty place: two dark marks where the missing note should be
        gx, gy, gz, _ = pts[self.gap]
        c.front.put(gx - 1, gy, C('nimbri-plume', 0))
        c.front.put(gx + 1, gy, C('nimbri-plume', 0))
        if not still:
            # the answer: one pale note flying in from far away toward the gap, never quite there
            k = int(t * 4)
            sx, sy = c.w - 4, 4
            fx = sx + (gx - sx) * (k + 1) / 5
            fy = sy + (gy - sy) * (k + 1) / 5
            for s in range(1, 5):
                c.front.put(fx + s * (sx - gx) / 24, fy + s * (sy - gy) / 24, C('ice-rock', 2))
            c.front.rect(fx, fy, fx + 1, fy + 1, C('ice-rock', 4))

    def scan(self, c):
        gx, gy, _, _ = self.note_pts(c, self.still_t)[self.gap]
        bracket(c.ui, gx - 4, gy - 4, gx + 4, gy + 4, UI_BAD, 2)
        leader(c.ui, gx + 4, gy + 4, 34, c.h - 16)
        readout(c.ui, 1, c.h - 15, ['PITCH 11 NOTES', 'NOTE 12: NO READ'], cols=[UI_HI, UI_BAD])


# ---- Thrum: the vote. Filaments grow toward what the colony wants done; each tip votes;
#      when most agree, the spores go.
class Thrum(People):
    key, name, hull, title, margin, seed = 'thrum', 'THRUM', 'verdant.sporelight', 'THE VOTE: FILAMENTS GROW TOWARD THE JOB, EACH TIP VOTES, THE MAJORITY ACTS', 24, 16
    still_t = 0.6
    target = (78, -6)
    # seven filaments: (root in hull coords, passes behind the hull?)
    roots = [((60, 10), False), ((44, 4), False), ((30, 2), True), ((66, 30), False),
             ((64, 60), False), ((10, 14), True), ((70, 56), False)]
    # which tips vote yes on each frame (still = frame 3 without the spores)
    yes = [{0}, {0, 3}, {0, 3, 4}, {0, 1, 3, 4}]

    def paths(self, c):
        if hasattr(self, '_paths'):
            return self._paths
        rnd = random.Random(3)
        tx, ty = self.target
        out = []
        for k, ((x0, y0), far) in enumerate(self.roots):
            a = 2 * math.pi * k / len(self.roots)
            ex, ey = tx + 9 * math.cos(a) - 2, ty + 8 * math.sin(a) + 3
            amp, freq, ph = rnd.uniform(2, 4), rnd.uniform(1.5, 2.6), rnd.uniform(0, 6.3)
            pts = []
            steps = int(math.hypot(ex - x0, ey - y0))
            nx, ny = -(ey - y0) / max(1, steps), (ex - x0) / max(1, steps)
            for s in range(steps + 1):
                u = s / steps
                w = amp * math.sin(u * freq * math.pi + ph) * math.sin(u * math.pi)
                p = (round(x0 + (ex - x0) * u + nx * w), round(y0 + (ey - y0) * u + ny * w))
                if not pts or pts[-1] != p:
                    pts.append(p)
            out.append((pts, far))
        self._paths = out
        return out

    def draw(self, c, t, still):
        f = 3 if still else int(t * 4)
        grown = (0.45, 0.7, 0.9, 1.0)[f]
        tips = []
        for k, (pts, far) in enumerate(self.paths(c)):
            n = max(2, int(len(pts) * grown))
            for i, (x, y) in enumerate(pts[:n]):
                px, py = c.P(x, y)
                if far:
                    c.back.put(px, py, C('organic-green', 1))
                elif c.inside(px, py):
                    if i % 2 == 0:
                        c.front.put(px, py, C('organic-green', 4))
                else:
                    c.front.put(px, py, C('thrum-glow', 1) if i % 5 == 0 else C('organic-green', 3))
            tips.append((c.P(*pts[n - 1]), far, k))
        for (x, y), far, k in tips:
            if far:
                continue
            if k in self.yes[f]:
                c.front.rect(x - 1, y - 1, x, y, C('thrum-glow', 2))
                c.front.put(x - 1, y - 1, C('thrum-glow', 3))
            else:
                c.front.rect(x - 1, y - 1, x, y, C('organic-green', 0))
                c.front.put(x - 1, y - 1, C('organic-green', 2))
        if f == 3 and not still:
            tx, ty = c.P(*self.target)
            r2 = random.Random(9)
            for k in range(22):
                a = r2.uniform(0, 2 * math.pi)
                d = r2.uniform(3, 13)
                c.front.put(tx + math.cos(a) * d, ty + math.sin(a) * d * 0.8,
                            r2.choice([C('thrum-glow', 1), C('thrum-glow', 2), C('thrum-glow', 3), C('organic-green', 4)]))

    def scan(self, c):
        tx, ty = c.P(*self.target)
        bracket(c.ui, tx - 12, ty - 10, tx + 10, ty + 12, UI, 2)
        leader(c.ui, tx - 12, ty + 12, 50, c.h - 16)
        readout(c.ui, 1, c.h - 15, ['PITCH: PENDING', 'VOTE 4 OF 7'], cols=[UI_BAD, UI_HI])


# ---- Quor: the chord. Each spire rings its own note at once; the rings cross and leave light where they meet.
#      The body's light moves through it. Their oldest stones read off the charts.
class Quor(People):
    key, name, hull, title, margin, seed = 'quor', 'QUOR', 'quor.bell', 'THE CHORD: EVERY SPIRE RINGS AT ONCE; LIGHT STAYS WHERE RINGS CROSS', 30, 17
    nodes = [((5, 3), 0.0, 0.9), ((18, 2), 0.37, 1.4), ((31, 3), 0.71, 0.6), ((18, 43), 0.2, 1.1)]
    still_t = 0.3

    def draw(self, c, t, still):
        hits = {}
        ring_px = []
        for ni, ((x, y), ph, rate) in enumerate(self.nodes):
            cx, cy = c.P(x, y)
            for k in range(2):
                r = 4 + ((t * rate + ph + k * 0.5) % 1.0) * 30
                gap0 = (ph * 6 + t * (1 + ni) * 2.1) % (2 * math.pi)
                n = int(2 * math.pi * r) + 8
                seen = set()
                for i in range(n):
                    a = 2 * math.pi * i / n
                    if (a - gap0) % (2 * math.pi) < 1.1:
                        continue
                    px, py = round(cx + r * math.cos(a)), round(cy + r * 0.62 * math.sin(a))
                    if (px, py) in seen:
                        continue
                    seen.add((px, py))
                    far = math.sin(a) < 0
                    fade = 2 if r < 16 else 1
                    ring_px.append((px, py, far, fade))
                    hits.setdefault((px, py), set()).add(ni)
        for (px, py, far, fade) in ring_px:
            if far:
                if (px + py) % 2 == 0:
                    c.back.put(px, py, C('quor-violet', fade - 1 if fade > 1 else 0))
            else:
                c.front.put(px, py, C('quor-violet', fade + 1))
        for (px, py), s in hits.items():
            if len(s) > 1:
                c.front.put(px, py, C('quor-violet', 4))
                c.front.put(px - 1, py, C('quor-violet', 3))
        # the inner light moves down through the body, a band at a time
        band = 0 if still else t * 46
        ramp = PAL['quor-violet']
        hull = c.hull
        for x in range(c.hw):
            for y in range(c.hh):
                p = hull.getpixel((x, y))
                if p[3] and p[:3] in ramp:
                    i = ramp.index(p[:3])
                    if (y - band) % 23 < 4 and i < 4:
                        hull.putpixel((x, y), ramp[i + 1] + (255,))
                    elif (y - band + 11) % 23 < 2 and i > 0:
                        hull.putpixel((x, y), ramp[i - 1] + (255,))

    def scan(self, c):
        cx, cy = c.P(18, 22)
        scale_ring(c.ui, cx, cy, 24, 15, ticks=20, stop=0.55)
        leader(c.ui, cx + 20, cy + 9, c.w - 30, c.h - 16)
        readout(c.ui, c.w - 64, c.h - 15, ['PITCH: OFF SCALE', '7 PITCHES AT ONCE'], cols=[UI_BAD, UI_HI])


# ---- Tessel: the swap. Space is traded a cube at a time: a part here for an equal part there.
#      Is it the same ship afterwards? The Tessel are still discussing it.
class Tessel(People):
    key, name, hull, title, margin, seed = 'tessel', 'TESSEL', 'tessel.osprey', 'THE SWAP: SPACE TRADED A CUBE AT A TIME (ON THE OSPREY)', 22, 18
    stars = 0.02
    dust = 0.02
    # (tile a in hull coords, tile b in hull coords) per frame; mode: 'mark', 'swap', 'copy'
    plan = [((33, 20), (66, 6), 'mark'), ((33, 20), (66, 6), 'swap'), ((8, 28), (-20, 34), 'mark'), ((8, 28), (-20, 34), 'copy')]
    still_plan = ((33, 20), (66, 6), 'mark')
    T = 9

    def cube(self, L, x, y, s, hi):
        d = 3
        far = C('tessel-trace', 0)
        for (ax, ay, bx, by) in ((x + d, y - d, x + s + d, y - d), (x + s + d, y - d, x + s + d, y + s - d)):
            L.line(ax, ay, bx, by, far, dotted=1)
        for (ax, ay) in ((x, y), (x + s, y), (x + s, y + s)):
            L.line(ax, ay, ax + d, ay - d, far)
        col = C('tessel-trace', 2 if hi else 1)
        L.line(x, y, x + s, y, col)
        L.line(x, y, x, y + s, col)
        L.line(x + s, y, x + s, y + s, col)
        L.line(x, y + s, x + s, y + s, col)
        L.put(x, y, C('tessel-trace', 3))

    def draw(self, c, t, still):
        a, b, mode = self.still_plan if still else self.plan[int(t * 4)]
        ax, ay = c.P(*a)
        bx, by = c.P(*b)
        s = self.T

        def hook(img, ax=ax, ay=ay, bx=bx, by=by, mode=mode):
            if mode == 'mark':
                return img
            ta = img.crop((ax + 1, ay + 1, ax + s, ay + s))
            tb = img.crop((bx + 1, by + 1, bx + s, by + s))
            img = img.copy()
            img.paste(ta, (bx + 1, by + 1))
            if mode == 'swap':
                img.paste(tb, (ax + 1, ay + 1))
            return img

        c.post.append(hook)
        # the cube frames are drawn after the swap so they stay put
        L = Layer(c.w, c.h)
        self.cube(L, ax, ay, s, True)
        self.cube(L, bx, by, s, mode != 'mark')
        if mode == 'mark':
            for (x, y) in bresenham(ax + s, ay + s // 2, bx, by + s // 2)[2:-2:3]:
                L.put(x, y, C('tessel-trace', 1))
        c.post.append(lambda img, L=L: (img.alpha_composite(L.img), img)[1])

    def scan(self, c):
        a, b, _ = self.still_plan
        bx, by = c.P(*b)
        leader(c.ui, bx + 4, by + self.T + 1, c.w - 30, c.h - 16)
        readout(c.ui, c.w - 64, c.h - 15, ['SAME PART: YES', 'SAME PART: NO'], cols=[UI_HI, UI_BAD])


# ---- Morrow: the burrow. Their magic takes things away: starlight, outline, the ship itself.
#      Only the eyes stay.
class Morrow(People):
    key, name, hull, title, margin, seed = 'morrow', 'MORROW', 'morrow.murmur', 'THE BURROW: MAGIC THAT TAKES AWAY STARLIGHT, OUTLINE AND SHIP. THE EYES STAY', 30, 19
    stars = 0.05
    dust = 0.12
    eyes = [(16, 18), (29, 18)]
    still_t = 0.35

    def path(self, c, u):
        # a winding burrow through the starfield, under the ship and out
        x = 4 + u * (c.w - 8)
        y = c.h * 0.55 + math.sin(u * 7.1) * 22 + math.sin(u * 2.3 + 1) * 8
        return x, y

    def holes(self, c, t, still):
        head = 0.45 if still else 0.25 + t * 0.7
        tail = max(0.0, head - 0.55)
        holes = set()
        steps = 160
        for i in range(steps + 1):
            u = tail + (head - tail) * i / steps
            x, y = self.path(c, u)
            w = 3 + 2 * math.sin(u * 13) ** 2
            for dx in range(-5, 6):
                for dy in range(-5, 6):
                    if dx * dx + dy * dy <= w * w:
                        holes.add((int(x) + dx, int(y) + dy))
        return holes

    def draw(self, c, t, still):
        holes = self.holes(c, t, still)
        for (x, y) in holes:
            if 0 <= x < c.w and 0 <= y < c.h:
                c.bg.putpixel((x, y), NAVY0 + (255,))
        # a hole in space: its far wall (lower right inside the cut) catches the upper-left light
        for (x, y) in holes:
            if (x + 1, y) not in holes or (x, y + 1) not in holes:
                if 0 <= x < c.w and 0 <= y < c.h:
                    c.bg.putpixel((x, y), C('morrow-dusk', 2) + (255,))
        # the hull goes missing where the burrow passes over it, all but the eyes
        for x in range(c.hw):
            for y in range(c.hh):
                if (x + c.m, y + c.m) in holes and (x, y) not in self.eyes:
                    c.hull.putpixel((x, y), (0, 0, 0, 0))
        for (x, y) in self.eyes:
            px, py = c.P(x, y)
            c.front.put(px, py, C('steel', 4))

    def scan(self, c):
        x, y = self.path(c, 0.3)
        bracket(c.ui, x - 6, y - 6, x + 6, y + 6, UI, 2)
        leader(c.ui, x + 6, y - 6, c.w - 40, 10)
        readout(c.ui, c.w - 50, 1, ['TUNING -40%', 'SIZE: 0'], cols=[UI_BAD, UI_HI])


# ---- Pelagi: the said thing. Colour on the mantle is speech, and said strongly enough it leaves the hull
#      and hangs in space, still saying it.
class Pelagi(People):
    key, name, hull, title, margin, seed = 'pelagi', 'PELAGI', 'pelagi.cuttle', 'THE SAID THING: COLOUR SPEECH LEAVES THE HULL AND HANGS THERE, STILL SAYING IT', 26, 20
    still_t = 0.3
    words = ['stripe', 'rings', 'split', 'flash']
    inks = [C('eidu-ribbon', 3), C('pelagi-coral', 4), C('ice-rock', 2)]
    mantle = (23, 20)
    cloud_at = (58, 4)
    speak_from = (36, 12)

    def spots(self, c):
        if hasattr(self, '_spots'):
            return self._spots
        ramp = PAL['pelagi-coral']
        res = []
        for x in range(c.hw):
            for y in range(3, 40):
                p = c.hull.getpixel((x, y))
                if p[3] and p[:3] not in ramp and p[:3] not in PAL['steel']:
                    res.append((x, y))
        self._spots = res
        return res

    def colour(self, word, x, y, cx, cy):
        if word == 'stripe':
            return self.inks[((x + y) // 4) % 3]
        if word == 'rings':
            return self.inks[int(math.hypot(x - cx, (y - cy) * 0.8) // 4) % 3]
        if word == 'split':
            return self.inks[0] if x < cx else self.inks[2]
        return self.inks[1]

    def cloud(self):
        rnd = random.Random(4)
        pts = []
        while len(pts) < 70:
            x, y = rnd.gauss(0, 6), rnd.gauss(0, 4.5)
            if x * x / 100 + y * y / 49 < 1:
                pts.append((round(x), round(y)))
        return list(dict.fromkeys(pts))

    def draw(self, c, t, still):
        f = int(t * 4) % 4
        word = self.words[1] if still else self.words[f]
        prev = self.words[0] if still else self.words[(f - 1) % 4]
        cx, cy = self.mantle
        for (x, y) in self.spots(c):
            px, py = c.P(x, y)
            col = self.colour(word, x, y, cx, cy)
            c.front.put(px, py, col)
            c.front.put(px, py + 1, col)
        # the cloud says what the hull said a moment ago, drifting off and thinning as it goes
        drift = 0 if still else f * 2
        ox, oy = c.P(self.cloud_at[0] + drift, self.cloud_at[1] - drift)
        for i, (x, y) in enumerate(self.cloud()):
            if not still and f == 3 and i % 3 == 0:
                continue
            c.front.put(ox + x, oy + y, self.colour(prev, x + 30, y + 20, 30, 20))
        if not still and f == 0:
            # the moment of saying it: a thin stream from the mantle out to the cloud
            for k, (x, y) in enumerate(bresenham(*c.P(*self.speak_from), ox - 8, oy + 3)):
                if k % 3 == 0:
                    c.front.put(x, y, self.inks[k % 2])

    def scan(self, c):
        ox, oy = c.P(*self.cloud_at)
        bracket(c.ui, ox - 11, oy - 8, ox + 11, oy + 8, UI, 2)
        leader(c.ui, ox - 6, oy + 8, 30, c.h - 16)
        x, y = 1, c.h - 15
        readout(c.ui, x, y, ['TUNING:    ', 'PITCH:     '])
        c.ui.rect(x + 30, y + 2, x + 34, y + 6, C('pelagi-coral', 4))
        c.ui.rect(x + 30, y + 8, x + 34, y + 12, C('eidu-ribbon', 3))


# ---- Eidu: the two answers. Each partner's magic is its own knot, wound round its own hull at its own count.
#      Where the two knots cross, it happens. Both readings are right.
class Eidu(People):
    key, name, hull, title, margin, seed = 'eidu', 'EIDU', 'eidu.thread', 'THE TWO ANSWERS: EACH PARTNER WINDS ITS OWN RING; WHERE THEY CROSS, IT HAPPENS', 24, 21
    still_t = 0.55

    def ring(self, cx, cy, rx, ry, lobes, amp, rot):
        """A partner's ring round its own hull, bulged into `lobes` (two for one partner, three for the other)."""
        pts = []
        n = 240
        for i in range(n):
            a = 2 * math.pi * i / n
            r = 1 + amp * math.cos(lobes * a + rot)
            pts.append((round(cx + rx * r * math.cos(a)), round(cy + ry * r * math.sin(a)), math.sin(a)))
        return pts

    def draw(self, c, t, still):
        u = self.still_t if still else t
        rot = 1.0 if still else t * 2 * math.pi
        # the big partner's ring slides down its hull; the small partner's slides up: they disagree
        A = self.ring(*c.P(15, 16 + 44 * u), 21, 7, 2, 0.25, rot)
        B = self.ring(*c.P(44, 70 - 42 * u), 17, 6, 3, 0.3, -rot * 1.5)
        for pts, ramp in ((A, 'ice-rock'), (B, 'industrial-ochre')):
            for i, (x, y, z) in enumerate(pts):
                if z < 0:
                    if i % 2 == 0:
                        c.back.put(x, y, C(ramp, 1))
                else:
                    c.front.put(x, y, C(ramp, 3 if z < 0.5 else 4))
        a_set = {(x, y) for x, y, z in A}
        b_set = {(x, y) for x, y, z in B}
        done = []
        for (x, y) in sorted(a_set & b_set):
            if any(abs(x - hx) < 4 and abs(y - hy) < 4 for hx, hy in done):
                continue
            done.append((x, y))
            # where the two rings cross, the thing happens: a bright knot with a small flash
            c.front.rect(x - 1, y - 1, x, y, C('vela-alloy', 4))
            for dx, dy in ((-3, -1), (2, -3), (3, 1), (-1, 3)):
                c.front.put(x + dx, y + dy, C('vela-alloy', 3))

    def scan(self, c):
        u = self.still_t
        ax, ay = c.P(-6, 16 + 44 * u)
        bx, by = c.P(61, 70 - 42 * u)
        bracket(c.ui, ax - 3, ay - 3, ax + 3, ay + 3, UI, 1)
        bracket(c.ui, bx - 3, by - 3, bx + 3, by + 3, UI, 1)
        leader(c.ui, ax, ay + 3, 6, c.h - 22)
        leader(c.ui, bx, by + 3, c.w - 20, c.h - 22)
        readout(c.ui, 1, c.h - 21, ['PITCH 300HZ  OK', 'PITCH 410HZ  OK', 'BOTH VALID'], cols=[UI_HI, UI_HI, UI_BAD])


PEOPLES = [Klykk(), Glubbi(), Varkuun(), Ool(), Nimbri(), Thrum(), Quor(), Tessel(), Morrow(), Pelagi(), Eidu()]
FRAMES = [0.0, 0.25, 0.5, 0.75]


def render(p, t, still, scanned=False):
    c = Ctx(sprite('hull.' + p.hull), p.margin, p.seed, p.dust, p.stars)
    p.draw(c, t, still)
    img = c.compose()
    if scanned:
        p.scan(c)
        img.alpha_composite(c.ui.img)
    return img


def big(img, s):
    return img.resize((img.width * s, img.height * s), Image.NEAREST)


LABEL = C('steel', 3)
HEAD = C('steel', 4)
SHEET_BG = C('space-navy', 1)
PANEL_BG = C('space-navy', 2)


def people_sheet(peoples, path, S=3):
    rows = []
    for p in peoples:
        still = render(p, p.still_t, True)
        frames = [render(p, t, False) for t in FRAMES]
        scanned = render(p, p.still_t, True, scanned=True)
        rows.append((p, still, frames, scanned))
    gap = 6
    width = max(6 * (r[1].width * S + gap) for r in rows) + 2 * gap
    heights = [18 + r[1].height + 12 + r[1].height * S + 14 + gap for r in rows]
    sheet = Image.new('RGBA', (width, sum(heights) + 24), SHEET_BG + (255,))
    text(sheet, 'ALIEN MAGIC - CONCEPT (CANDIDATE) - STILL, FOUR FRAMES OF THE LOOP, AND SCANNED BY HUMAN INSTRUMENTS', gap, 8, HEAD, 2)
    y = 24
    for (p, still, frames, scanned), h in zip(rows, heights):
        sheet.paste(Image.new('RGBA', (width - 2 * gap, h - gap), PANEL_BG + (255,)), (gap, y))
        text(sheet, f'{p.name} - {p.hull.split(".")[1].upper()} - {p.title}', gap + 6, y + 5, HEAD, 2)
        yy = y + 20
        x = gap + 6
        text(sheet, '1X:', x, yy + 2, LABEL)
        x += 16
        for im in [still] + frames + [scanned]:
            sheet.alpha_composite(im, (x, yy))
            x += im.width + 4
        yy += still.height + 10
        x = gap + 6
        labels = ['STILL (REDUCE MOTION)', 'FRAME 1', 'FRAME 2', 'FRAME 3', 'FRAME 4', 'SCANNED (HUMAN INSTRUMENTS)']
        for im, lab in zip([still] + frames + [scanned], labels):
            sheet.alpha_composite(big(im, S), (x, yy))
            text(sheet, lab, x, yy + im.height * S + 4, LABEL)
            x += im.width * S + gap
        y += h
    if '--rows' in sys.argv:
        print(path, [sum(heights[:i]) + 24 for i in range(len(heights))], heights)
    sheet.save(path)
    print('wrote', path, sheet.size)


# ---------------------------------------------------------------- human measured magic (Kestrel) for comparison
def human_kestrel(scanned):
    c = Ctx(sprite('hull.union.kestrel'), 24, 30, 0.035, 0.012)
    # the Union signature stone: a cut hexagonal shard on a clasp cradle, symmetric, violet, with a glint
    sx, sy = c.P(20, -3)
    shard = ['..a..', '.abc.', 'abbcd', 'abbcd', 'abbcd', '.bcd.', '..d..']
    tones = {'a': C('magic-violet', 4), 'b': C('magic-violet', 3), 'c': C('magic-violet', 2), 'd': C('magic-violet', 1)}
    for j, row in enumerate(shard):
        for i, ch in enumerate(row):
            if ch in tones:
                c.front.put(sx - 2 + i, sy + j, tones[ch])
    c.front.put(sx - 1, sy + 1, C('magic-prism', 1))
    c.front.put(sx - 2, sy + 9, C('steel', 3))
    c.front.put(sx + 2, sy + 9, C('steel', 2))
    img = c.compose()
    if scanned:
        scale_ring(c.ui, sx, sy + 3, 8, 5, ticks=12)
        leader(c.ui, sx + 8, sy + 3, c.w - 40, 6)
        readout(c.ui, c.w - 50, 1, ['PITCH 412HZ', 'TUNING 98%'])
        img.alpha_composite(c.ui.img)
    return img


def compare_sheet(path):
    S = 3
    gap = 8
    hum = human_kestrel(True)
    hum_still = human_kestrel(False)
    aliens = [(p, render(p, p.still_t, True, scanned=True)) for p in PEOPLES]
    cols = 4
    cw = max(im.width for _, im in aliens) * 2 + gap
    ch = max(im.height for _, im in aliens) * 2 + 24
    left_w = hum.width * S + 2 * gap
    width = left_w + cols * cw + 3 * gap
    rows_n = math.ceil(len(aliens) / cols)
    table_h = 190
    height = 40 + max(hum.height * S + 60, rows_n * ch) + table_h
    sheet = Image.new('RGBA', (width, height), SHEET_BG + (255,))
    text(sheet, 'HUMAN MEASURED MAGIC VS ALIEN MAGIC - THE SAME INSTRUMENTS ON BOTH (CANDIDATE)', gap, 8, HEAD, 2)
    # left: the human ship
    sheet.paste(Image.new('RGBA', (left_w, hum.height * S + 52), PANEL_BG + (255,)), (gap, 30))
    text(sheet, 'HUMAN (UNION KESTREL)', 2 * gap, 36, HEAD, 2)
    sheet.alpha_composite(big(hum, S), (2 * gap - 4, 50))
    sheet.alpha_composite(hum_still, (2 * gap, 50 + hum.height * S + 4))
    text(sheet, '1X', 2 * gap + hum_still.width + 4, 52 + hum.height * S + 4, LABEL)
    # right: the aliens at 2x
    x0 = left_w + 2 * gap
    for i, (p, im) in enumerate(aliens):
        cx = x0 + (i % cols) * cw
        cy = 30 + (i // cols) * ch
        sheet.paste(Image.new('RGBA', (cw - 4, ch - 4), PANEL_BG + (255,)), (cx, cy))
        text(sheet, f'{p.name} ({p.hull.split(".")[1].upper()})', cx + 4, cy + 4, HEAD, 2)
        sheet.alpha_composite(big(im, 2), (cx + 2, cy + 18))
    # the table
    ty = height - table_h + 6
    rows = [
        ('', 'HUMAN', 'ALIEN'),
        ('SOURCE', 'HUMSTONE, CUT AND CLASPED', 'HUMSTONE NEVER CUT: OWED, REMEMBERED, GROWN, SUNG, TRADED'),
        ('SHAPE', 'CLOSED, SYMMETRIC: CUBE TETRA HEX', 'NO JOB SHAPES: GROWN, LOPSIDED, OPEN, OR SWAPPED'),
        ('COLOUR', 'MAGIC VIOLET + PRISM GLINT', "THE PEOPLE'S OWN RAMP, NEVER MAGIC VIOLET, NEVER THE GLINT"),
        ('MOTION', 'REPEATS EXACTLY, LIKE MACHINERY', 'NEVER QUITE REPEATS: LAGS, VOTES, WAITS, ANSWERS'),
        ('ON THE GAUGE', 'A NUMBER AND A UNIT', 'A READING THAT IS WRONG IN THE SAME WAY EVERY TIME'),
        ('', '', '(CHARTED STRANGENESS: ONLY THE OLDEST THINGS GO TRULY OFF THE CHARTS)'),
    ]
    for j, (a, b, cc) in enumerate(rows):
        col = HEAD if j == 0 else LABEL
        text(sheet, a, gap + 4, ty + j * 24, col, 2)
        text(sheet, b, gap + 4 + 120, ty + j * 24, C('magic-violet', 4) if j else col, 2)
        text(sheet, cc, gap + 4 + 420, ty + j * 24, C('industrial-ochre', 3) if j else col, 2)
    sheet.save(path)
    print('wrote', path, sheet.size)


def overview_1x(path):
    gap = 6
    ims = [(p, render(p, p.still_t, True)) for p in PEOPLES]
    width = sum(im.width + gap for _, im in ims) + gap
    h = max(im.height for _, im in ims)
    lines2, cur, cw = [], [], gap
    for p, im in ims:
        if cw + im.width * 2 + gap > width:
            lines2.append(cur)
            cur, cw = [], gap
        cur.append(im)
        cw += im.width * 2 + gap
    lines2.append(cur)
    sheet = Image.new('RGBA', (width, 20 + h + 10 + len(lines2) * (h * 2 + gap) + 4), SHEET_BG + (255,))
    text(sheet, 'ALIEN MAGIC STILLS AT 1X (TOP) AND 2X (BELOW), IN GAME COLOURS ON SPACE', gap, 6, HEAD)
    x = gap
    for p, im in ims:
        sheet.alpha_composite(im, (x, 18))
        x += im.width + gap
    y2 = 18 + h + 8
    for line in lines2:
        x = gap
        for im in line:
            sheet.alpha_composite(big(im, 2), (x, y2))
            x += im.width * 2 + gap
        y2 += h * 2 + gap
    sheet.save(path)
    print('wrote', path, sheet.size)


# ---------------------------------------------------------------- the alien-built hulls humans fly (proposal)
def unstone(c, boxes, ramp, keep=None):
    """Mock-up of a recipe change: human-style violet stones inside `boxes` repainted in the yard's own ramp."""
    vio = PAL['magic-violet'] + PAL['magic-prism']
    target = PAL[ramp]
    for (x0, y0, x1, y1) in boxes:
        for x in range(max(0, x0), min(c.hw, x1 + 1)):
            for y in range(max(0, y0), min(c.hh, y1 + 1)):
                if keep and keep[0] <= x <= keep[2] and keep[1] <= y <= keep[3]:
                    continue
                p = c.hull.getpixel((x, y))
                if p[3] and p[:3] in vio:
                    i = vio.index(p[:3]) if p[:3] in PAL['magic-violet'] else 4
                    c.hull.putpixel((x, y), target[min(len(target) - 1, round(i * (len(target) - 1) / 5))] + (255,))


class AtlasLedger(Klykk):
    name, hull, margin = 'ATLAS (KLYKK FOUNDRIES)', 'klykk.atlas', 18
    rods = [((46, 16), (46, 32)), ((21, 42), (8, 55)), ((55, 42), (68, 55))]
    core = None

    def draw(self, c, t, still):
        unstone(c, [(34, 18, 42, 26), (20, 52, 28, 60), (47, 52, 55, 60)], 'klykk-brass')
        Klykk.draw(self, c, t, still)


class HearthMemory(Glubbi):
    name, hull, margin = 'HEARTH (GLUBBI FLUIDWORKS)', 'glubbi.hearth', 22
    buds = ((4, 6, -0.8, -0.9, 0.0), (68, 6, 0.8, -0.9, 0.5))
    echo_off = (-9, 8)

    def draw(self, c, t, still):
        unstone(c, [(9, 7, 19, 15), (53, 7, 63, 15)], 'coolant-teal')
        Glubbi.draw(self, c, t, still)


class MantaSaid(Pelagi):
    name, hull, margin = 'MANTA (PELAGI TIDE-WORKS)', 'pelagi.manta', 24
    mantle = (30, 24)
    cloud_at = (66, 4)
    speak_from = (44, 14)
    ward = (26, 30, 34, 36)

    def spots(self, c):
        if hasattr(self, '_spots'):
            return self._spots
        x0, y0, x1, y1 = self.ward
        res = []
        for x in range(c.hw):
            for y in range(c.hh):
                p = c.hull.getpixel((x, y))
                if p[3] and p[:3] in PAL['magic-violet'] and not (x0 <= x <= x1 and y0 <= y <= y1):
                    res.append((x, y))
        self._spots = res
        return res


class OspreySwap(Tessel):
    name = 'OSPREY (TESSEL ASSEMBLY)'

    def draw(self, c, t, still):
        unstone(c, [(0, 10, 55, 58)], 'tessel-trace')
        Tessel.draw(self, c, t, still)


def plain(hull_key, m, seed):
    c = Ctx(sprite(hull_key), m, seed, 0.02, 0.006)
    return c.compose()


def yards_sheet(path, S=3):
    gap = 8
    yards = [AtlasLedger(), HearthMemory(), MantaSaid(), OspreySwap()]
    rows = []
    for y in yards:
        today = plain('hull.' + y.hull, y.margin, y.seed)
        still = render(y, y.still_t, True)
        moving = render(y, 0.25, False)
        rows.append((y, today, still, moving))
    width = max(3 * (r[1].width * S + gap) + 3 * (r[1].width + 4) for r in rows) + 4 * gap
    height = 30 + sum(r[1].height * S + 30 for r in rows) + 60
    sheet = Image.new('RGBA', (width, height), SHEET_BG + (255,))
    text(sheet, 'ALIEN-BUILT HULLS HUMANS FLY - TODAY (R2) VS PROPOSED (CANDIDATE)', gap, 8, HEAD, 2)
    yy = 30
    for (y, today, still, moving) in rows:
        h = today.height * S + 24
        sheet.paste(Image.new('RGBA', (width - 2 * gap, h), PANEL_BG + (255,)), (gap, yy))
        text(sheet, y.name, 2 * gap, yy + 5, HEAD, 2)
        x = 2 * gap
        for im, lab in ((today, 'TODAY: R2 HUMAN STONES'), (still, 'PROPOSED: STILL'), (moving, 'PROPOSED: MOVING')):
            sheet.alpha_composite(big(im, S), (x, yy + 20))
            text(sheet, lab, x + 2, yy + 22, LABEL)
            x += im.width * S + gap
        for im in (today, still, moving):
            sheet.alpha_composite(im, (x, yy + 20))
            x += im.width + 4
        text(sheet, '1X', x - 3 * (today.width + 4), yy + 22 + today.height + 2, LABEL)
        yy += h + 6
    notes = ['THE SHIELD STONE STAYS HUMAN STANDARD (VIOLET), SO THE SHIELD BAR READS THE SAME ON EVERY SHIP YOU FLY.',
             'THE EXTRA HUMAN-STYLE STONES COME OFF (REPAINTED HERE AS A MOCK-UP) AND THE YARD S OWN MAGIC GOES ON.']
    for i, n in enumerate(notes):
        text(sheet, n.replace(' S OWN', "'S OWN"), gap, yy + 6 + i * 14, LABEL, 2)
    sheet = sheet.crop((0, 0, width, yy + 36))
    sheet.save(path)
    print('wrote', path, sheet.size)


if __name__ == '__main__':
    people_sheet(PEOPLES[0:4], f'{OUT}/alien-magic-1-klykk-glubbi-varkuun-ool.png')
    people_sheet(PEOPLES[4:8], f'{OUT}/alien-magic-2-nimbri-thrum-quor-tessel.png')
    people_sheet(PEOPLES[8:11], f'{OUT}/alien-magic-3-morrow-pelagi-eidu.png')
    compare_sheet(f'{OUT}/alien-magic-vs-human.png')
    overview_1x(f'{OUT}/alien-magic-1x.png')
    yards_sheet(f'{OUT}/alien-magic-yards.png')
