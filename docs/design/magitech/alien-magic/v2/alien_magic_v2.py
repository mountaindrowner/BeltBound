"""Alien magic v2 concept sheets (design proposal, candidate; not game code).

Builds on ../alien_magic.py (v1, imported read-only) and draws:
- the peoples whose idea changed in v2 (Quor, Morrow, Glubbi, Pelagi, Eidu): still, four frames, scanned;
- the spread: all eleven stills grouped as slightly eldritch or out of left field, with each source;
- two "gameplay moment" mock frames with HUD context: the Quor chord field and the Morrow between looks.

Palette tones only (art/style/palette.json), whole pixels, hard alpha, light from the upper left, far parts darker
and behind (art/style/depth-and-shapes.md). HUD marks are a pixel mock of the DOM HUD, in its colours.

Needs the compiled sprites: run `npm run art:compile` first (read-only use of public/assets). Offline, deterministic.

    python3 -I docs/design/magitech/alien-magic/v2/alien_magic_v2.py <repo root> <out dir>
"""
import importlib.util
import math
import os
import random
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('alien_magic_v1', os.path.join(HERE, '..', 'alien_magic.py'))
am = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(am)

C, PAL, NAVY0, Layer, text, text_w, bresenham = am.C, am.PAL, am.NAVY0, am.Layer, am.text, am.text_w, am.bresenham
UI, UI_HI, UI_DIM, UI_BAD = am.UI, am.UI_HI, am.UI_DIM, am.UI_BAD
bracket, readout, leader, scale_ring, sprite, big = am.bracket, am.readout, am.leader, am.scale_ring, am.sprite, am.big
LABEL, HEAD, SHEET_BG, PANEL_BG = am.LABEL, am.HEAD, am.SHEET_BG, am.PANEL_BG
OUT = sys.argv[2] if len(sys.argv) > 2 else 'docs/design/magitech/alien-magic/v2'


# ---------------------------------------------------------------- shared pieces
def rock(L, cx, cy, rx, ry, seed, ramp='belt-rock', ore=None, keep=None):
    """A lumpy rock lit from the upper left, its lower-right rim darkest. `ore` flecks it with a ramp's bright tones."""
    rnd = random.Random(seed)
    k = [rnd.uniform(-0.12, 0.12) for _ in range(5)]
    px = []
    for x in range(int(cx - rx - 2), int(cx + rx + 3)):
        for y in range(int(cy - ry - 2), int(cy + ry + 3)):
            dx, dy = (x - cx) / rx, (y - cy) / ry
            d = math.hypot(dx, dy)
            a = math.atan2(dy, dx)
            lim = 1 + sum(k[i] * math.cos((i + 2) * a + i) for i in range(5))
            if d <= lim:
                lit = (-dx - dy) * 0.9 + (1 - d) * 0.8
                i = 2 + int(round(lit * 1.4))
                if d > lim - 0.28 and dx + dy > 0:
                    i = min(i, 1)
                px.append((x, y, max(0, min(4, i))))
    for (x, y, i) in px:
        if keep is None or (x, y) in keep:
            L.put(x, y, C(ramp, i))
    if ore:
        r2 = random.Random(seed + 7)
        for (x, y, i) in sorted(px)[::max(1, len(px) // 6)]:
            if i >= 2 and r2.random() < 0.8:
                L.put(x, y, C(ore, 3))
                L.put(x + 1, y, C(ore, 2))
    return {(x, y) for x, y, _ in px}


def outline_of(points):
    return sorted((x, y) for (x, y) in points
                  if any((x + dx, y + dy) not in points for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))))


def ghost(L, points, dx, dy, col, every=2):
    for i, (x, y) in enumerate(outline_of(points)):
        if i % every == 0:
            L.put(x + dx, y + dy, col)


def lock_reticle(L, x0, y0, x1, y1, col, notches=True):
    """The game's lock shape: corner brackets, four notches pointing in from the sides, a pip over the top."""
    bracket(L, x0, y0, x1, y1, col, 3)
    if notches:
        mx, my = (x0 + x1) // 2, (y0 + y1) // 2
        L.line(x0 - 2, my, x0, my, col)
        L.line(x1, my, x1 + 2, my, col)
        L.line(mx, y1, mx, y1 + 2, col)
        L.put(mx, y0 - 3, col)
        L.put(mx - 1, y0 - 2, col)
        L.put(mx + 1, y0 - 2, col)


def chip(L, x, y, s, col=UI_HI, frame=UI_DIM):
    readout(L, x, y, [s], col=col, frame=frame)


# ---------------------------------------------------------------- v2 peoples (only those whose idea changed)
class QuorV2(am.Quor):
    """Struck, a Quor stone rings for ever at half the beat of what struck it. Small dotted rings: the strikes
    (two per answer); the big open rings: the answers. Light stays where answers cross."""
    title = 'STRUCK TWICE, RINGS ONCE, FOR EVER; LIGHT STAYS WHERE THE ANSWERS CROSS'

    def draw(self, c, t, still):
        super().draw(c, t, still)
        for ni, ((x, y), ph, rate) in enumerate(self.nodes):
            cx, cy = c.P(x, y)
            for k in range(2):
                p = (t * rate * 2 + ph + k * 0.5) % 1.0
                if still:
                    p = 0.5
                r = 2 + p * 7
                n = int(2 * math.pi * r) + 4
                for i in range(n):
                    a = 2 * math.pi * i / n
                    if math.sin(a) < 0 or i % 2:
                        continue
                    c.front.put(cx + r * math.cos(a), cy + r * 0.62 * math.sin(a), C('quor-violet', 2))

    def scan(self, c):
        cx, cy = c.P(18, 22)
        scale_ring(c.ui, cx, cy, 24, 15, ticks=20, stop=0.55)
        leader(c.ui, cx + 20, cy + 9, c.w - 30, c.h - 22)
        readout(c.ui, c.w - 84, c.h - 21, ['STRUCK 2, ANSWERS 1', 'PITCH: OFF SCALE', 'ANSWER -1 BEAT'],
                cols=[UI_HI, UI_BAD, UI_BAD])


class MorrowV2(am.Morrow):
    """Morrow magic runs on not being watched. Seen, the ship holds still; between looks it burrows on."""
    title = 'BETWEEN LOOKS: IT MOVES ONLY WHILE NOTHING WATCHES IT; THE EYES STAY'
    margin = 30
    poses = [(0.30, True), (0.47, False), (0.64, True), (0.84, False)]
    still_pose = (0.30, True)

    def path(self, c, u):
        # the burrow winds across the frame and stays inside it
        return 12 + u * (c.w - 24), c.h * 0.48 + math.sin(u * 6.3) * 15

    def at(self, c, u):
        x, y = self.path(c, u)
        return int(round(x)) - 23, int(round(y)) - 15

    def draw(self, c, t, still):
        u, seen = self.still_pose if still else self.poses[int(t * 4) % 4]
        head = u - 0.05 if seen else u + 0.03
        tail = max(0.0, head - 0.42)
        holes = set()
        for i in range(161):
            v = tail + (head - tail) * i / 160
            x, y = self.path(c, v)
            w = 3 + 2 * math.sin(v * 13) ** 2
            for dx in range(-5, 6):
                for dy in range(-5, 6):
                    if dx * dx + dy * dy <= w * w:
                        holes.add((int(x) + dx, int(y) + dy))
        paint_burrow(c.bg, holes)
        ox, oy = self.at(c, u)
        hull = c.hull.copy()
        c.hull = Image.new('RGBA', hull.size, (0, 0, 0, 0))
        for x in range(hull.width):
            for y in range(hull.height):
                gone = (x + ox, y + oy) in holes or not seen
                if gone and (x, y) not in self.eyes:
                    hull.putpixel((x, y), (0, 0, 0, 0))
        c.back.img.alpha_composite(hull, (ox, oy)) if 0 <= ox and 0 <= oy else None
        for (x, y) in self.eyes:
            eye(c.front, ox + x, oy + y)
        tag = 'WATCHED' if seen else 'NOT WATCHED'
        text(c.front.img, tag, 2, c.h - 7, C('coolant-teal', 3) if seen else C('coolant-teal', 1))

    def scan(self, c):
        ox, oy = self.at(c, self.still_pose[0])
        lock_reticle(c.ui, ox + 3, oy + 5, ox + 42, oy + 27, UI)
        leader(c.ui, ox + 42, oy + 5, c.w - 30, 12)
        readout(c.ui, c.w - 70, 1, ['LOCK: HELD STILL', 'SIZE: 0'], cols=[UI_HI, UI_BAD])


class GlubbiV2(am.Glubbi):
    """The tank remembers both ways: the echo is where things will be, two seconds early."""
    title = 'THE TANK REMEMBERS AHEAD: ECHOES OF WHERE THINGS WILL BE, TWO SECONDS EARLY'
    echo_off = (9, -8)
    rock_at = (-13, 60)
    drift = (0.2, -1.0)

    def rock_pos(self, c, t, still):
        u = 0.4 if still else t
        x, y = c.P(*self.rock_at)
        return x + self.drift[0] * 8 * u, y + self.drift[1] * 8 * u

    def draw(self, c, t, still):
        super().draw(c, t, still)
        x, y = self.rock_pos(c, t, still)
        pts = rock(c.front, x, y, 5, 4, 5, 'belt-rock')
        p = t % 1.0
        tone = 3 if (still or p >= 0.75 or p < 0.25) else 2
        ghost(c.front, {(int(a), int(b)) for a, b in pts}, round(self.drift[0] * 12), round(self.drift[1] * 12),
              C('coolant-teal', tone), 1)

    def scan(self, c):
        x, y = self.rock_pos(c, self.still_t, True)
        ex, ey = x + self.drift[0] * 12, y + self.drift[1] * 12
        bracket(c.ui, ex - 6, ey - 5, ex + 6, ey + 5, UI, 2)
        leader(c.ui, ex + 6, ey + 5, 40, c.h - 16)
        readout(c.ui, 1, c.h - 15, ['ECHO +2S', 'ALWAYS RIGHT'], cols=[UI_HI, UI_BAD])


class PelagiV2(am.Pelagi):
    """A said thing holds while it is true. This cloud says there is ore in the rock under it; when the ore is
    taken (frame 4), the cloud falls apart."""
    title = 'THE TRUE THING: A COLOUR SENTENCE HOLDS IN SPACE WHILE IT IS TRUE, AND FALLS APART WHEN NOT'
    cloud_at = (58, 2)

    def draw(self, c, t, still):
        f = 1 if still else int(t * 4) % 4
        word = self.words[f]
        cx, cy = self.mantle
        for (x, y) in self.spots(c):
            px, py = c.P(x, y)
            col = self.colour(word, x, y, cx, cy)
            c.front.put(px, py, col)
            c.front.put(px, py + 1, col)
        ox, oy = c.P(*self.cloud_at)
        mined = (f == 3)
        rock(c.back, ox, oy + 10, 7, 5, 9, 'silicate-rock', ore=None if mined else 'industrial-ochre')
        if mined:
            c.back.put(ox + 5, oy + 7, C('exhaust', 2))
        for i, (x, y) in enumerate(self.cloud()):
            if mined:
                if i % 3:
                    continue
                x, y = round(x * 1.6), round(y * 1.5)
            col = self.colour('rings', x + 30, y + 20, 30, 20)
            c.front.put(ox + x, oy + y, col)
        if f == 0:
            for k, (x, y) in enumerate(bresenham(*c.P(*self.speak_from), ox - 8, oy + 3)):
                if k % 3 == 0:
                    c.front.put(x, y, self.inks[k % 2])

    def scan(self, c):
        ox, oy = c.P(*self.cloud_at)
        bracket(c.ui, ox - 11, oy - 8, ox + 11, oy + 8, UI, 2)
        leader(c.ui, ox - 6, oy + 8, 30, c.h - 16)
        readout(c.ui, 1, c.h - 15, ['CLOUD: TRUE', 'SAYS: ORE HERE'], cols=[UI_HI, UI_HI])


class EiduV2(am.Eidu):
    """Between an Eidu pair a thing can be in two places, both real: one rock, mined at either."""
    title = 'BOTH PLACES: BETWEEN THE PAIR ONE ROCK IS IN TWO PLACES, BOTH REAL'
    rocks = [(54, 12), (4, 76)]

    def draw(self, c, t, still):
        a, b = (c.P(*r) for r in self.rocks)
        for k, (x, y) in enumerate(bresenham(a[0], a[1], b[0], b[1])):
            if k % 3 == 0:
                c.back.put(x, y, C('vela-alloy', 2))
        super().draw(c, t, still)
        pulse = still or int(t * 4) % 2 == 0
        for (x, y) in (a, b):
            rock(c.front, x, y, 4, 3.4, 12, 'belt-rock', ore='industrial-ochre')
            if pulse:
                for dx, dy in ((-6, 0), (6, 0), (0, -5), (0, 5)):
                    c.front.put(x + dx, y + dy, C('vela-alloy', 3))

    def scan(self, c):
        a, b = (c.P(*r) for r in self.rocks)
        for (x, y) in (a, b):
            bracket(c.ui, x - 6, y - 5, x + 6, y + 5, UI, 2)
        leader(c.ui, b[0] + 6, b[1] + 5, 40, c.h - 22)
        readout(c.ui, 1, c.h - 15, ['ROCK AT 2 PLACES', 'BOTH VALID'], cols=[UI_HI, UI_BAD])


class KlykkV2(am.Klykk):
    """Klykk magic is debt, not humstone. Same ledger as v1; the owed bead is a bigger, clearer hole."""
    title = 'THE LEDGER: DEBT MOVES THE SHIP. EVERY PUSH IS OWED SOMEWHERE, IN THREES, AND IT SUMS TO ZERO'

    def bead(self, L, x, y, lit):
        if lit:
            return super().bead(L, x, y, lit)
        # an owed bead: a hole in the ledger, a size up from the lit bead so it reads at 1x
        for dx in range(-3, 4):
            for dy in range(-3, 4):
                d = abs(dx) + abs(dy)
                if d == 3:
                    L.put(x + dx, y + dy, C('klykk-brass', 4 if dx + dy < 0 else 2))
                elif d < 3:
                    L.put(x + dx, y + dy, NAVY0)
        L.put(x, y, C('klykk-brass', 1))


class OolV2(am.Ool):
    """Ool magic is cold, not humstone. Motes slow and stop near the ship from every direction (not rain), and a
    blast that went off in the pocket long ago is still going off: it does not move in any frame."""
    title = 'THE COLD POCKET: TIME RUNS SLOW IN THE COLD; WHAT STOPS HERE STAYS STOPPED'
    blast = (-8, 74)

    def draw(self, c, t, still):
        rnd = random.Random(5)
        fx, fy = c.P(self.FX, self.FY)
        ph = 0 if still else t * 10
        for i in range(70):
            mx, my = rnd.uniform(0, c.w), rnd.uniform(0, c.h)
            ang = rnd.uniform(0, 2 * math.pi)
            d0 = math.hypot((mx - fx) / self.RX, (my - fy) / self.RY)
            s = max(0.0, min(1.0, (d0 - 0.45) / 0.55))
            x, y = mx + math.cos(ang) * ph * s, my + math.sin(ang) * ph * s
            if c.inside(x, y):
                continue
            ln = round(3 * s)
            if ln == 0:
                c.back.put(x, y, C('ice-rock', 4 if i % 3 == 0 else 3))
            else:
                c.back.line(x, y, x - math.cos(ang) * ln, y - math.sin(ang) * ln, C('ool-mist', 1))
                c.back.put(x, y, C('ool-mist', 3))
        # the stopped blast: shock front, flame tongues and hull flakes, all held exactly where they were
        bx, by = c.P(*self.blast)
        for a in range(0, 360, 14):
            r = math.radians(a)
            c.front.put(bx + 9 * math.cos(r), by + 7 * math.sin(r), C('exhaust', 0) if a % 28 else C('exhaust', 1))
        for k in range(7):
            r = math.radians(k * 51 + 10)
            for d in range(2, 6):
                c.front.put(bx + d * math.cos(r), by + d * 0.8 * math.sin(r), C('exhaust', 3 if d < 3 else 2 if d < 5 else 1))
        for k, (dx, dy) in enumerate(((-11, -4), (10, -6), (12, 5), (-8, 8), (2, -11))):
            c.front.rect(bx + dx, by + dy, bx + dx + 1, by + dy, C('steel', 2))
            c.front.put(bx + dx, by + dy, C('steel', 3))
        c.front.rect(bx - 1, by - 1, bx, by, C('exhaust', 3))
        # frost ferns and the breath, as v1
        f = int(t * 4)
        for j, (x, y) in enumerate(self.tips(c)):
            px, py = c.P(x, y)
            if still:
                self.fern(c.front, px, py, 7 + (j % 3), 100 + j)
            else:
                self.fern(c.front, px, py, 2 + f * 3 + (j % 3), 100 + j)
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
        super().scan(c)
        bx, by = c.P(*self.blast)
        bracket(c.ui, bx - 12, by - 12, bx + 13, by + 10, UI, 2)
        readout(c.ui, 1, c.h - 15, ['BLAST: STILL GOING', 'STOPPED 112 YEARS'], cols=[UI_HI, UI_BAD])


# ---------------------------------------------------------------- the spread (eldritch vs left field)
V2 = {'quor': QuorV2(), 'morrow': MorrowV2(), 'glubbi': GlubbiV2(), 'pelagi': PelagiV2(), 'eidu': EiduV2(),
      'klykk': KlykkV2(), 'ool': OolV2()}
ALL = [V2.get(p.key, p) for p in am.PEOPLES]
BY = {p.key: p for p in ALL}
SPREAD = [
    ('SLIGHTLY ELDRITCH: FAMILIAR STUFF THAT BEHAVES AS IF IT KNOWS SOMETHING', [
        ('quor', 'HUMSTONE: STRUCK ONCE, NEVER STOPS'),
        ('glubbi', 'HUMSTONE IN WATER: REMEMBERS AHEAD'),
        ('thrum', 'HUMSTONE DUST: EATEN AND GROWN'),
        ('eidu', 'HUMSTONE: TWO THAT DISAGREE'),
        ('ool', 'NOT HUMSTONE: COLD'),
    ]),
    ('OUT OF LEFT FIELD: A RULE NOBODY EXPECTED, SENSIBLE FROM THE INSIDE', [
        ('morrow', 'NOT HUMSTONE: NOT BEING WATCHED'),
        ('klykk', 'NOT HUMSTONE: DEBT'),
        ('pelagi', 'NOT HUMSTONE: TRUTH'),
        ('nimbri', 'NOT HUMSTONE: THE REPLY'),
        ('tessel', 'NOT HUMSTONE: PLACE'),
        ('varkuun', 'HUMSTONE: GROWN IN WOUNDS'),
    ]),
]


def spread_sheet(path):
    gap, S = 8, 2
    bands = []
    for head, items in SPREAD:
        ims = [(BY[k], src, am.render(BY[k], BY[k].still_t, True)) for k, src in items]
        bands.append((head, ims))
    colw = 0
    for _, ims in bands:
        for p, src, im in ims:
            for part in src.split(': '):
                colw = max(colw, im.width * S, text_w(part, 2) + 4)
    colw += gap
    hmax = max(im.height for _, ims in bands for _, _, im in ims) * S
    width = gap * 2 + 6 * colw
    band_h = 22 + hmax + 56
    sheet = Image.new('RGBA', (width, 30 + len(bands) * (band_h + gap)), SHEET_BG + (255,))
    text(sheet, 'ALIEN MAGIC V2 - THE SPREAD: WHAT EACH PEOPLE DRAWS ON (CANDIDATE, STILL POSES AT 2X)', gap, 8, HEAD, 2)
    y = 30
    for head, ims in bands:
        sheet.paste(Image.new('RGBA', (width - 2 * gap, band_h), PANEL_BG + (255,)), (gap, y))
        text(sheet, head, gap + 6, y + 6, HEAD, 2)
        x = gap + 6
        for p, src, im in ims:
            sheet.alpha_composite(big(im, S), (x, y + 22 + hmax - im.height * S))
            text(sheet, p.name, x, y + 26 + hmax, HEAD, 2)
            col = C('industrial-ochre', 3) if src.startswith('NOT') else LABEL
            for j, part in enumerate(src.split(': ')):
                text(sheet, part + (':' if j == 0 and ': ' in src else ''), x, y + 40 + hmax + j * 12, col, 2)
            x += colw
        y += band_h + gap
    sheet.save(path)
    print('wrote', path, sheet.size)


# ---------------------------------------------------------------- gameplay moments: a pixel mock of flight with the HUD
W, H = 320, 180


class Scene:
    def __init__(self, seed, dust=0.015, stars=0.007):
        self.bg = am.make_bg(W, H, seed, dust, stars)
        self.back, self.mid, self.front, self.fx, self.ui = (Layer(W, H) for _ in range(5))
        self.sprites = []  # (img, x, y, layer index: 0 under the mid layer, 1 over it)

    def put_sprite(self, img, x, y, over=False):
        self.sprites.append((img, int(x), int(y), over))

    def compose(self):
        img = self.bg.copy()
        img.alpha_composite(self.back.img)
        for (s, x, y, over) in self.sprites:
            if not over:
                img.alpha_composite(s, (x, y))
        img.alpha_composite(self.mid.img)
        for (s, x, y, over) in self.sprites:
            if over:
                img.alpha_composite(s, (x, y))
        img.alpha_composite(self.front.img)
        img.alpha_composite(self.fx.img)
        img.alpha_composite(self.ui.img)
        return img


def bar(L, x, y, w, frac, kind):
    L.rect(x - 1, y - 1, x + w + 1, y + 3, NAVY0)
    L.rect(x, y, x + w, y + 2, C('space-navy', 2))
    n = int(round(w * frac))
    for i in range(n + 1):
        if kind == 'hull':
            cols = (C('coolant-teal', 3), C('coolant-teal', 3), C('coolant-teal', 2))
        elif kind == 'arc':
            cols = (C('magic-violet', 4), C('magic-violet', 2), C('magic-violet', 2))
        else:
            q = i / w
            col = C('magic-violet', 2) if q < 0.4 else C('magic-violet', 4) if q < 0.65 else C('industrial-ochre', 4) if q < 0.8 else C('hazard-red', 3)
            cols = (col, col, col)
        for j, col in enumerate(cols):
            L.put(x + i, y + j, col)


def disc(L, cx, cy, r, fill, rim, hi=None):
    for x in range(cx - r - 1, cx + r + 2):
        for y in range(cy - r - 1, cy + r + 2):
            d = math.hypot(x - cx, y - cy)
            if d <= r - 0.5:
                L.put(x, y, fill)
            elif d <= r + 0.5:
                L.put(x, y, hi if (hi and x - cx + y - cy < -r * 0.4) else rim)


def hud(L, arc, heat, hull=0.92, big_word='FIRE', big_ramp='hazard-red', arc_note=None, heat_down=False, objective=None,
        scan_wait=None, sigils=True):
    # top left: hull, Arcshell and heat, as in the flight HUD (teal hull, violet Arcshell with a pale crest, heat ramp)
    text(L.img, 'HULL', 4, 4, UI_HI)
    bar(L, 40, 5, 60, hull, 'hull')
    text(L.img, 'ARCSHELL', 4, 11, UI_HI)
    bar(L, 40, 12, 60, arc / 60, 'arc')
    text(L.img, f'{arc}/60', 104, 11, C('magic-violet', 4))
    text(L.img, 'HEAT', 4, 18, UI_HI)
    bar(L, 40, 19, 60, heat, 'heat')
    if arc_note:
        chip(L, 128, 9, arc_note, col=UI_HI, frame=UI)
    if heat_down:
        for k in range(3):
            hx = 104 + k * 5
            L.put(hx, 18, UI)
            L.put(hx + 2, 18, UI)
            L.put(hx + 1, 19, UI)
            L.put(hx + 1, 20, UI_HI)
    if objective:
        w = text_w(objective) + 6
        chip(L, (W - w) // 2 + 30, 3, objective, col=UI_HI, frame=UI_DIM)
    # bottom left: the stick
    for a in range(0, 360, 12):
        L.put(20 + 14 * math.cos(math.radians(a)), H - 20 + 14 * math.sin(math.radians(a)), C('steel', 1))
    disc(L, 23, H - 22, 5, C('steel', 1), C('steel', 2), C('steel', 3))
    # bottom right: the big button says its one word; the small ones are icons
    bx, by = W - 22, H - 22
    disc(L, bx, by, 13, C(big_ramp, 1), C(big_ramp, 2), C(big_ramp, 3))
    text(L.img, big_word, bx - text_w(big_word) // 2, by - 2, C(big_ramp, 4))
    # LOCK (brackets) and SCAN (pulse arcs)
    lx, ly = W - 50, H - 11
    disc(L, lx, ly, 7, C('space-navy', 2), C('steel', 2))
    bracket(L, lx - 3, ly - 3, lx + 3, ly + 3, UI_HI, 1)
    sx, sy = W - 50, H - 30
    disc(L, sx, sy, 7, C('space-navy', 2), C('steel', 2))
    L.put(sx, sy, UI_HI)
    for r in (2, 4):
        for a in range(200, 341, 20):
            L.put(sx + r * math.cos(math.radians(a)), sy + r * math.sin(math.radians(a)), UI if scan_wait is None else UI_DIM)
    if scan_wait is not None:
        text(L.img, scan_wait, sx - 3, sy + 1, UI_HI)
    if sigils:
        for i, (gx, gy) in enumerate(((W - 32, H - 45), (W - 14, H - 45))):
            for dx in range(-4, 5):
                for dy in range(-4, 5):
                    if abs(dx) + abs(dy) <= 4:
                        L.put(gx + dx, gy + dy, C('magic-violet', 1) if abs(dx) + abs(dy) < 4 else C('magic-violet', 3))
            text(L.img, str(i + 1), gx - 1, gy - 2, C('magic-violet', 5))


def place(img, cx, cy):
    return cx - img.width // 2, cy - img.height // 2


# ---- the Quor chord field (two bell-ships in the Shoal, as in content today: the Tuning Fork and the Overtone)
BELL_A = (262, 56)   # centre of the Tuning Fork
BELL_B = (44, 74)    # centre of the Overtone
PERIOD = 4.0         # seconds per answer at the beat


def bell_rings(t, struck=False):
    """Ring pixels per bell at time t (seconds): (bell, x, y, far, tone). Three rings per bell in flight at once."""
    out = []
    for bi, ((cx, cy), ph, spin) in enumerate(((BELL_A, 0.0, 0.7), (BELL_B, 0.43, -0.9))):
        period = PERIOD * (2 if struck else 1)
        for k in range(3):
            p = ((t / period) + ph + k / 3) % 1.0
            r = 12 + p * 190
            gap0 = (bi * 2.0 + k * 2.1 + t * spin) % (2 * math.pi)
            n = int(2 * math.pi * r) + 8
            seen = set()
            for i in range(n):
                a = 2 * math.pi * i / n
                if (a - gap0) % (2 * math.pi) < 0.6:
                    continue
                far = math.sin(a) < 0
                tone = 4 if r < 60 else 3 if r < 140 else 2
                for dr in ((0,) if far else (0, 1)):
                    x, y = round(cx + (r + dr) * math.cos(a)), round(cy + (r + dr) * 0.62 * math.sin(a))
                    if (x, y) in seen or not (0 <= x < W and 0 <= y < H):
                        continue
                    seen.add((x, y))
                    out.append((bi, x, y, far, tone - dr))
    return out


def chord_nodes(rings):
    owners = {}
    for (bi, x, y, far, tone) in rings:
        owners.setdefault((x, y), set()).add(bi)
    nodes = []
    for (x, y) in sorted(owners):
        if len(owners[(x, y)]) > 1 and not any(abs(x - a) < 6 and abs(y - b) < 6 for a, b in nodes):
            nodes.append((x, y))
    return nodes


def draw_rings(sc, rings):
    for (bi, x, y, far, tone) in rings:
        if far:
            if (x + y) % 2 == 0:
                sc.back.put(x, y, C('quor-violet', tone - 1))
        else:
            sc.mid.put(x, y, C('quor-violet', tone))


def node_glow(L, x, y, strong=True, arm=5):
    """A node: light that stays where two answers cross. A small bright core; strong nodes flare in four arms."""
    L.rect(x - 1, y - 1, x + 1, y + 1, C('quor-violet', 4))
    for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2)):
        L.put(x + dx, y + dy, C('quor-violet', 3))
    if strong:
        for d in range(3, arm + 1):
            tone = 4 if d < arm * 0.4 else 3 if d < arm * 0.75 else 2
            for (dx, dy) in ((-d, 0), (d, 0), (0, -int(d * 0.8)), (0, int(d * 0.8))):
                L.put(x + dx, y + dy, C('quor-violet', tone))


def quor_scene(beat):
    """beat 1: a lone ring crosses you; beat 2: on a node; beat 3: both bells struck, a standing node over a seam."""
    sc = Scene(41)
    rnd = random.Random(3)
    for i in range(9):
        rock(sc.back, rnd.randint(90, W - 70), rnd.randint(30, H - 10), rnd.choice((2, 3, 3, 4)), 2.6, 100 + i,
             'silicate-rock')
    bell = sprite('hull.quor.bell')
    sc.put_sprite(bell, *place(bell, *BELL_A))
    sc.put_sprite(bell, *place(bell, *BELL_B))
    kes = sprite('hull.union.kestrel')
    gnat = sprite('hull.ragline.gnat').rotate(180, expand=True)
    want = (156, 112)
    if beat == 3:
        t = 9.0
        rings = bell_rings(t, struck=True)
    else:
        # pick the moment: for beat 2 a node sits at the wanted spot; for beat 1 a lone ring does
        best = None
        for i in range(400):
            tt = 0.5 + i * 0.01
            rr = bell_rings(tt)
            nn = chord_nodes(rr)
            if beat == 2:
                d = min(math.hypot(x - want[0], y - want[1]) for x, y in nn) if nn else 999
            else:
                near = [math.hypot(x - want[0], y - want[1]) for (bi, x, y, far, tone) in rr if not far]
                d = (min(near) if near else 999) + (0 if all(math.hypot(x - want[0], y - want[1]) > 30 for x, y in nn) else 50)
            if best is None or d < best[0]:
                best = (d, tt)
        t = best[1]
        rings = bell_rings(t)
    nodes = chord_nodes(rings)
    draw_rings(sc, rings)
    for (x, y) in nodes:
        node_glow(sc.mid, x, y, strong=True, arm=4)
    if beat == 1:
        px, py = min(((x, y) for (bi, x, y, far, tone) in rings if not far),
                     key=lambda p: math.hypot(p[0] - want[0], p[1] - want[1]))
        sc.put_sprite(kes, *place(kes, px, py), over=True)
        # the Arcshell's recharge held: its outline broken while the ring passes through it
        for a in range(0, 360, 9):
            if a % 27:
                sc.fx.put(px + 23 * math.cos(math.radians(a)), py + 24 * math.sin(math.radians(a)), C('magic-violet', 3))
        hud(sc.ui, arc=31, heat=0.55, arc_note='RECHARGE HELD')
    elif beat == 2:
        px, py = min(nodes, key=lambda p: math.hypot(p[0] - want[0], p[1] - want[1]))
        node_glow(sc.mid, px, py, strong=True, arm=34)
        sc.put_sprite(kes, *place(kes, px, py), over=True)
        # the Arcshell (human violet) taking light from the node (Quor lilac)
        for a in range(0, 360, 5):
            sa = math.sin(math.radians(a))
            sc.fx.put(px + 23 * math.cos(math.radians(a)), py + 24 * sa, C('magic-violet', 4 if sa < -0.3 else 3))
        # a raider above, locked, its shots breaking on the Arcshell
        gx, gy = 178, 30
        sc.put_sprite(gnat, *place(gnat, gx, gy))
        lock_reticle(sc.ui, gx - 15, gy - 15, gx + 15, gy + 15, C('hazard-red', 3))
        hit = (px + 8, py - 23)
        for k, (x, y) in enumerate(bresenham(gx - 2, gy + 14, *hit)):
            if 4 < k and k % 8 < 3:
                sc.fx.put(x, y, C('hazard-red', 3))
        for dx, dy in ((0, 0), (-1, -1), (2, -1), (1, 1), (-2, 0)):
            sc.fx.put(hit[0] + dx, hit[1] + dy, C('magic-violet', 5))
        # the next node, charted two seconds ahead (in the clear part of the screen)
        for dt in (2.0, 2.5, 1.5, 3.0):
            later = [n for n in chord_nodes(bell_rings(t + dt))
                     if 60 < n[0] < 240 and 40 < n[1] < 150 and 40 < math.hypot(n[0] - px, n[1] - py) < 110]
            if later:
                nx, ny = min(later, key=lambda p: math.hypot(p[0] - px, p[1] - py))
                bracket(sc.ui, nx - 5, ny - 4, nx + 5, ny + 4, UI, 2)
                lab = f'NODE {dt:g}S'
                cx = nx + 7 if nx < px else nx + 7
                chip(sc.ui, cx, ny + 6, lab)
                break
        hud(sc.ui, arc=42, heat=0.34, arc_note='RECHARGE X3', heat_down=True)
    else:
        # both bells struck: half the beat, bigger slower rings, and where they meet over a rock, a standing node
        seam = (156, 86)
        rock(sc.back, seam[0], seam[1] + 1, 6, 4.5, 77, 'silicate-rock')
        node_glow(sc.mid, *seam, strong=True, arm=16)
        for (bx, by) in (BELL_A, BELL_B):
            for dx, dy in ((0, 0), (-1, 1), (1, 1), (0, -2)):
                sc.fx.put(bx - 12 + dx, by + 4 + dy, C('exhaust', 2))
        px, py = 156, 146
        sc.put_sprite(kes, *place(kes, px, py), over=True)
        for (bx, by) in (BELL_A, BELL_B):
            for k, (x, y) in enumerate(bresenham(px, py - 22, bx - 12, by + 4)):
                if k % 10 < 2:
                    sc.fx.put(x, y, C('exhaust', 1))
        L = sc.ui
        for a in range(0, 360, 10):
            L.put(seam[0] + 12 * math.cos(math.radians(a)), seam[1] + 9 * math.sin(math.radians(a)), UI if a < 250 else UI_DIM)
        leader(L, seam[0] + 12, seam[1], 190, 104)
        readout(L, 190, 98, ['STANDING NODE', 'SEAM: HUMSTONE'], cols=[UI_HI, UI_HI])
        hud(L, arc=60, heat=0.08, objective='STRIKE BOTH BELLS', scan_wait='2')
    if beat in (1, 2):
        ax, ay = BELL_A
        bracket(sc.ui, ax - 20, ay - 25, ax + 20, ay + 25, UI, 3)
        leader(sc.ui, ax - 10, ay + 25, 236, 92)
        readout(sc.ui, 236, 92, ['BEAT 2:1', 'PITCH: OFF SCALE'], cols=[UI_HI, UI_BAD])
    return sc.compose()


def paint_burrow(img, holes):
    """A hole cut in space: empty inside, its far wall (lower right, inside the cut) catching the upper-left light."""
    for (x, y) in sorted(holes):
        if not (0 <= x < img.width and 0 <= y < img.height):
            continue
        col = NAVY0
        if (x + 1, y) not in holes or (x, y + 1) not in holes:
            col = C('morrow-dusk', 3)
        elif (x + 2, y) not in holes or (x, y + 2) not in holes:
            col = C('morrow-dusk', 2)
        elif (x - 1, y) not in holes or (x, y - 1) not in holes:
            col = C('morrow-dusk', 1)
        img.putpixel((x, y), col + (255,))


def eye(L, x, y):
    """A Morrow eye: two bright reflective pixels with a dim shine under them. Always shown."""
    L.put(x, y, C('steel', 4))
    L.put(x + 1, y, C('ice-rock', 3))
    L.put(x, y + 1, C('ice-rock', 2))
    L.put(x + 1, y + 1, C('morrow-dusk', 4))


# ---- the Morrow between looks (a Murmur trader you have come to deal with)
def morrow_scene(beat):
    """beat 1: look away and it burrows off; beat 2: the scan pulse catches it mid-burrow; beat 3: hold LOCK, dock."""
    sc = Scene(52, dust=0.24, stars=0.03)
    mur = sprite('hull.morrow.murmur')
    kes = sprite('hull.union.kestrel')
    eyes = [(16, 18), (29, 18)]

    def path(u):
        return 40 + u * 250, 70 + math.sin(u * 5.2) * 26 + math.sin(u * 1.7 + 1) * 10

    def burrow(u0, u1):
        holes = set()
        for i in range(241):
            u = u0 + (u1 - u0) * i / 240
            x, y = path(u)
            w = 3.5 + 2 * math.sin(u * 17) ** 2
            for dx in range(-6, 7):
                for dy in range(-6, 7):
                    if dx * dx + dy * dy <= w * w:
                        holes.add((int(x) + dx, int(y) + dy))
        paint_burrow(sc.bg, holes)
        return holes

    def murmur_at(u, holes, seen, missing=0.0):
        cx, cy = path(u)
        ox, oy = int(cx) - mur.width // 2, int(cy) - mur.height // 2
        im = mur.copy()
        for x in range(im.width):
            for y in range(im.height):
                gone = ((x + ox, y + oy) in holes and x < im.width * missing) or not seen
                if gone and (x, y) not in eyes:
                    im.putpixel((x, y), (0, 0, 0, 0))
        sc.put_sprite(im, ox, oy)
        for (x, y) in eyes:
            eye(sc.fx, ox + x, oy + y)
        return ox, oy

    def last_seen(u, label):
        cx, cy = path(u)
        ox, oy = int(cx) - mur.width // 2, int(cy) - mur.height // 2
        for (x, y) in eyes:
            sc.ui.put(ox + x, oy + y, UI_DIM)
        bracket(sc.ui, ox + 8, oy + 10, ox + 37, oy + 25, UI_DIM, 2)
        text(sc.ui.img, label, ox + 4, oy + 28, UI_DIM)

    if beat == 1:
        holes = burrow(0.05, 0.86)
        last_seen(0.30, 'LAST SEEN 2S')
        ox, oy = murmur_at(0.86, holes, seen=False)
        k = kes.rotate(90, expand=True)
        sc.put_sprite(k, *place(k, 70, 140), over=True)
        chip(sc.ui, 94, 128, 'NO LOCK', col=UI_DIM)
        hud(sc.ui, arc=60, heat=0.05, big_word='FIRE', big_ramp='steel')
    elif beat == 2:
        holes = burrow(0.05, 0.55)
        last_seen(0.30, 'LAST SEEN 4S')
        ox, oy = murmur_at(0.55, holes, seen=True, missing=0.55)
        px, py = 120, 150
        sc.put_sprite(kes, *place(kes, px, py), over=True)
        # the active scan pulse sweeping out: inside it, the Murmur is watched, and holds mid-burrow
        r = 118
        for a in range(0, 3600, 4):
            ang = math.radians(a / 10)
            x, y = px + r * math.cos(ang), py + r * 0.8 * math.sin(ang)
            sc.ui.put(x, y, UI if (a // 40) % 3 else UI_HI)
        bracket(sc.ui, ox + 8, oy + 8, ox + 39, oy + 26, UI, 3)
        chip(sc.ui, ox + 42, oy + 6, 'HELD 1S')
        hud(sc.ui, arc=60, heat=0.05, big_word='FIRE', big_ramp='steel', scan_wait='8')
    else:
        holes = burrow(0.05, 0.50)
        last_seen(0.30, 'LAST SEEN 6S')
        ox, oy = murmur_at(0.57, holes, seen=True, missing=0.25)
        px, py = 205, 140
        k = kes
        sc.put_sprite(k, *place(k, px, py), over=True)
        # LOCK held: the Murmur cannot move while it is watched; the reticle closes on almost nothing
        lock_reticle(sc.ui, ox + 8, oy + 9, ox + 39, oy + 27, UI)
        readout(sc.ui, ox + 46, oy - 6, ['LOCK: HELD STILL', 'SIZE: 0'], cols=[UI_HI, UI_BAD])
        for kk, (x, y) in enumerate(bresenham(px, py - 22, ox + 30, oy + 28)):
            if kk % 4 == 0 and kk > 2:
                sc.ui.put(x, y, UI)
        hud(sc.ui, arc=60, heat=0.05, big_word='DOCK', big_ramp='coolant-teal', objective='DELIVER: NO SCANS')
    return sc.compose()


def moment_sheet(path, title, scene, beats, notes):
    S = 3
    gap = 10
    main = scene(3 if 'MORROW' in title else 2)
    smalls = [scene(b) for b in (1, 2, 3)]
    width = gap + W * S + gap + W + gap
    note_h = 16 + len(notes) * 12
    height = 30 + H * S + 18 + note_h + gap
    sheet = Image.new('RGBA', (width, height), SHEET_BG + (255,))
    text(sheet, title, gap, 8, HEAD, 2)
    sheet.alpha_composite(big(main, S), (gap, 30))
    text(sheet, 'MOCK FRAME AT 3X. HUD WORDS ARE DRAFTS (NARRATIVE PASS BEFORE ANY GO IN). LOCK IS THE GAME\'S RETICLE SHAPE.',
         gap, 30 + H * S + 6, LABEL)
    x = gap + W * S + gap
    y = 30
    for i, (im, lab) in enumerate(zip(smalls, beats)):
        sheet.alpha_composite(im, (x, y))
        text(sheet, f'{i + 1}. {lab}', x, y + H + 3, LABEL)
        y += H + 14
    ny = 30 + H * S + 22
    for j, line in enumerate(notes):
        text(sheet, line, gap, ny + j * 12, HEAD if j == 0 else LABEL, 2 if j == 0 else 1)
    sheet.save(path)
    print('wrote', path, sheet.size)


QUOR_NOTES = [
    'THE QUOR CHORD FIELD (GAMEPLAY MOMENT, CANDIDATE)',
    'RINGS SWEEP OUT OF EACH BELL-SHIP ON ITS OWN BEAT. WHERE TWO RINGS CROSS, A NODE OF LIGHT HOLDS FOR ABOUT 2 S.',
    'IN A NODE: THE ARCSHELL RECHARGES 3X AND HEAT BLEEDS OFF. A LONE RING CROSSING YOU HOLDS THE RECHARGE FOR A BEAT.',
    'THE SCANNER CHARTS THE BEAT AND THE NEXT NODE A FEW SECONDS AHEAD. IT GIVES UP ON THE PITCH.',
    'STRIKE BOTH BELLS (ONE SHOT EACH): THEY ANSWER AT HALF THE BEAT, AND THEIR RINGS MEET OVER ONE FIXED POINT. DEEP SCAN IT: A SEAM.',
    'THE TUNING FORK AND THE OVERTONE ALREADY STAND IN THE SHOAL TOGETHER (CONTENT TODAY). ART: TODAY\'S CANDIDATE SPRITES.',
]
MORROW_NOTES = [
    'THE MORROW BETWEEN LOOKS (GAMEPLAY MOMENT, CANDIDATE)',
    'A MORROW SHIP MOVES ONLY WHILE NOTHING WATCHES IT. WATCHING = YOUR LOCK ON IT, OR INSIDE YOUR ACTIVE SCAN PULSE.',
    'LOOK AWAY AND IT BURROWS ON, LEAVING A LAST-SEEN MARK. ITS TWO EYES ALWAYS SHOW, SO IT IS NEVER LOST.',
    'THE PULSE HOLDS IT FOR A MOMENT; LOCK HOLDS IT FOR AS LONG AS YOU KEEP IT. FLY IN ON THE LOCK AND DOCK.',
    'MORROW PAY EXTRA FOR DISCRETION: DELIVERIES MADE WITHOUT A SCAN PULSE IN THEIR SECTOR. A DEEP SCAN OF THEIR SHIP IS RUDE.',
    'NO MORROW SHIP IS PLACED IN CONTENT YET: THIS NEEDS A CONTACT OR A TRADER. ART: TODAY\'S CANDIDATE SPRITES.',
]


if __name__ == '__main__':
    am.people_sheet([V2['quor'], V2['morrow']], f'{OUT}/alien-magic-v2-quor-morrow.png')
    am.people_sheet([V2['glubbi'], V2['pelagi'], V2['eidu']], f'{OUT}/alien-magic-v2-glubbi-pelagi-eidu.png')
    am.people_sheet([V2['klykk'], V2['ool']], f'{OUT}/alien-magic-v2-klykk-ool.png')
    spread_sheet(f'{OUT}/alien-magic-v2-spread.png')
    moment_sheet(f'{OUT}/alien-magic-v2-moment-quor.png', 'QUOR: RIDING THE CHORD - A GAMEPLAY MOMENT (MOCK, CANDIDATE)',
                 quor_scene, ['A LONE RING CROSSES YOU', 'ON A NODE (THE MAIN FRAME)', 'BOTH BELLS STRUCK'], QUOR_NOTES)
    moment_sheet(f'{OUT}/alien-magic-v2-moment-morrow.png', 'MORROW: BETWEEN LOOKS - A GAMEPLAY MOMENT (MOCK, CANDIDATE)',
                 morrow_scene, ['LOOK AWAY: IT BURROWS OFF', 'THE PULSE HOLDS IT', 'HOLD LOCK AND DOCK (MAIN)'], MORROW_NOTES)
