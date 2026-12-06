# MAGITECH, the Chantry ships (concept): 70% magic, 30% tech. Ancient wood, mana crystals, carved sigils,
# brass censers for thrust. Hand-authored from shapes. Every floating piece is its own layer so the page can
# move it; sigil rings, flames, ribbons and roots are drawn live by chantry.js from the manifest.
# Usage: python3 -I chantry.py <out dir>
import sys, os, json, math
from PIL import Image
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
def hx(h): return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
OUTL = hx('0a0b14')
MAT = {  # shadow, base, light, grain
    'heart': (hx('4a2616'), hx('7a4026'), hx('a8643a'), hx('5e301c')),
    'aged':  (hx('3e3226'), hx('6b5a44'), hx('9a8566'), hx('54463a')),
    'bark':  (hx('2e2016'), hx('4f3624'), hx('735238'), hx('3a281a')),
    'brass': (hx('6b4a1e'), hx('a8782e'), hx('e8c45a'), None),
    'steel': (hx('47596b'), hx('70889a'), hx('a7bbc4'), None),
    'cloth': (hx('8a7d62'), hx('b8ab8c'), hx('e2d8bc'), None),
    'iron':  (hx('2a3038'), hx('4a5562'), hx('7d8a99'), None),
    'stone': (hx('4a4a55'), hx('7a7c88'), hx('a6a9b4'), hx('5a5c68')),
    'slate': (hx('262d3e'), hx('414b64'), hx('68769a'), hx('303850')),
    'earth': (hx('33251a'), hx('573f2c'), hx('7a5c40'), hx('42301f')),
    'glass': (hx('235f67'), hx('398b89'), hx('74c5b3'), None),
}
RUST = hx('8a4a2a'); RIVET = hx('a7b4c2')
_X = {}
CRY = dict(v=hx('241a5c'), c=hx('5a4ae0'), C=hx('8fa0ff'), w=hx('eef0ff'), p=hx('ff9ad5'), k=hx('7ff0ff'))
SIG = dict(d=hx('5a4ae0'), m=hx('8fa0ff'), w=hx('eef0ff'))
CIR = dict(m=hx('7fd8ff'), w=hx('eef0ff'), d=hx('3a5ad0'))
def H(a, b): return ((a * 73856093) ^ (b * 19349663) ^ (a * b * 83492791)) & 0xffff

# ---- shapes: each returns a set of pixel coordinates ----
def rect(x0, y0, x1, y1): return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}
def poly(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; S = set()
    for y in range(int(min(ys)), int(max(ys)) + 1):
        for x in range(int(min(xs)), int(max(xs)) + 1):
            px, py, c = x + .5, y + .5, False
            for i in range(len(pts)):
                (ax, ay), (bx, by) = pts[i], pts[i - 1]
                if (ay > py) != (by > py) and px < (bx - ax) * (py - ay) / (by - ay) + ax: c = not c
            if c: S.add((x, y))
    return S
def ellipse(cx, cy, rx, ry): return {(x, y) for x in range(int(cx - rx) - 1, int(cx + rx) + 2) for y in range(int(cy - ry) - 1, int(cy + ry) + 2) if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1}
def seg(a, b, w):
    (ax, ay), (bx, by) = a, b; S = set(); L = max(1e-6, math.hypot(bx - ax, by - ay))
    for y in range(int(min(ay, by) - w) - 1, int(max(ay, by) + w) + 2):
        for x in range(int(min(ax, bx) - w) - 1, int(max(ax, bx) + w) + 2):
            t = max(0, min(1, ((x + .5 - ax) * (bx - ax) + (y + .5 - ay) * (by - ay)) / L / L))
            if math.hypot(x + .5 - (ax + t * (bx - ax)), y + .5 - (ay + t * (by - ay))) <= w / 2: S.add((x, y))
    return S
def path(pts, w):
    S = set()
    for i in range(len(pts) - 1): S |= seg(pts[i], pts[i + 1], w)
    return S

class Layer:
    def __init__(s, W, H):
        s.W, s.H = W, H; s.lab = {}; s.cry = []; s.glow = {}; s.over = {}; s.cyls = []
    def put(s, pts, mat, grain='v'):
        for p in pts:
            if 0 <= p[0] < s.W and 0 <= p[1] < s.H: s.lab[p] = (mat, grain)
    def cut(s, pts):
        for p in pts: s.lab.pop(p, None)
    def crystal(s, a, b, w):  # a long faceted gem between tips a and b
        (ax, ay), (bx, by) = a, b; L = math.hypot(bx - ax, by - ay); ux, uy = (bx - ax) / L, (by - ay) / L; nx, ny = -uy, ux
        pts = {}
        for y in range(int(min(ay, by)) - w, int(max(ay, by)) + w + 1):
            for x in range(int(min(ax, bx)) - w, int(max(ax, bx)) + w + 1):
                dx, dy = x + .5 - ax, y + .5 - ay; t = (dx * ux + dy * uy) / L; d = dx * nx + dy * ny
                if not 0 <= t <= 1: continue
                taper = min(t, 1 - t) * 2; hw = max(.55, w / 2 * min(1, taper * 1.7))
                if abs(d) <= hw: pts[(x, y)] = (t, d, hw)
        s.cry.append((pts, (nx, ny), a))
        for p in pts: s.lab[p] = ('cry', None)
    def cyl(s, x0, x1):  # round body: lit on the left, falling into shadow on the right
        s.cyls.append((x0, x1))
    def rivets(s, pts): s.over.update({p: RIVET for p in pts})
    def carve(s, pts, pal=SIG, node=None):  # glowing lines cut into the surface
        for p in pts: s.glow[p] = pal['m']
        for p in node or []: s.glow[p] = pal['w']
    def detail(s, pts, col):  # a fixed colour painted over the shading (bolts, seams, holes)
        for p in pts: s.over[p] = col
    def render(s):
        img = Image.new('RGBA', (s.W, s.H), (0, 0, 0, 0)); P = img.load(); lab = s.lab
        def same(x, y, m): v = lab.get((x, y)); return v is not None and v[0] == m
        for (x, y), (m, g) in lab.items():
            if m == 'cry': continue
            sh, base, li, gr = MAT[m]
            if not same(x, y - 1, m) or not same(x - 1, y, m): c = li
            elif not same(x, y + 1, m) or not same(x + 1, y, m): c = sh
            else:
                c = base
                if m == 'stone':
                    if y % 3 == 0 or x % 6 == (0 if (y // 3) % 2 else 3): c = gr
                    elif H(x, y) % 13 == 0: c = sh
                elif m == 'slate':
                    if y % 3 == 2 or (x % 4 == ((y // 3) % 2) * 2): c = gr
                elif m == 'earth':
                    if H(x, y) % 3 == 0: c = gr
                    elif H(x, y) % 11 == 0: c = li
                elif gr is not None:
                    a, b = (x, y // 5) if g == 'v' else (y, x // 5)
                    if H(a, b) % 5 == 0: c = gr
                    if H(x * 3, y * 7) % 41 == 0: c = sh  # knot
                    if m == 'bark' and H(x, y) % 4 == 0: c = gr
            P[x, y] = c
        for (x0, x1) in s.cyls:
            for (x, y), (m, g) in lab.items():
                if m == 'cry' or not x0 <= x <= x1: continue
                f = (x - x0) / max(1, x1 - x0); k = 1.12 if f < .22 else (.78 if f > .7 else (.9 if f > .55 else 1))
                if k != 1: r_, g_, b_, a_ = P[x, y]; P[x, y] = (min(255, int(r_ * k)), min(255, int(g_ * k)), min(255, int(b_ * k)), a_)
        for pts, (nx, ny), tip in s.cry:
            for (x, y), (t, d, hw) in pts.items():
                side = 1 if d >= 0 else -1; lit = (side * nx * -1 + side * ny * -1) > 0
                c = CRY['C'] if lit else CRY['c']
                if abs(d) > hw - 1 and not lit: c = CRY['v']
                if abs(d) < .6 and t < .5: c = CRY['w']
                P[x, y] = c
            P[int(tip[0]) if (int(tip[0]), int(tip[1])) in pts else list(pts)[0][0], int(tip[1]) if (int(tip[0]), int(tip[1])) in pts else list(pts)[0][1]] = CRY['w']
            ks = sorted(pts, key=lambda p: (pts[p][0], pts[p][1]))
            k = ks[len(ks) // 3]; P[k] = CRY['p']
        for p, c in s.over.items():
            if p in lab: P[p] = c
        out = img.copy(); O = out.load()
        for y in range(s.H):
            for x in range(s.W):
                if P[x, y][3]: continue
                if any(0 <= x + a < s.W and 0 <= y + b < s.H and P[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): O[x, y] = OUTL
        glow = None
        if s.glow:
            glow = Image.new('RGBA', (s.W, s.H), (0, 0, 0, 0)); G = glow.load()
            for (x, y), c in s.glow.items():
                if 0 <= x < s.W and 0 <= y < s.H: G[x, y] = c
        return out, glow

def ring_pts(cx, cy, r):  # a 1-px circle outline
    S = set()
    for k in range(64):
        a = k / 64 * math.tau; S.add((int(round(cx + math.cos(a) * r - .5)), int(round(cy + math.sin(a) * r - .5))))
    return S
def line_pts(a, b):
    (x0, y0), (x1, y1) = a, b; n = max(abs(x1 - x0), abs(y1 - y0), 1)
    return {(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)) for i in range(n + 1)}

SHIPS = []
def ship(name, W, H, layers, fx):
    files = []
    for lid, (L, bob) in layers.items():
        img, glow = L.render(); f = f'{name}-{lid}.png'; img.save(f'{OUT}/{f}'); e = dict(id=lid, src=f, bob=bob)
        if glow: glow.save(f'{OUT}/{name}-{lid}-glow.png'); e['glow'] = f'{name}-{lid}-glow.png'
        files.append(e)
    SHIPS.append(dict(id=name, W=W, H=H, layers=files, fx=fx))
    still = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for e in files:
        still.alpha_composite(Image.open(f'{OUT}/{e["src"]}'))
        if 'glow' in e: still.alpha_composite(Image.open(f'{OUT}/{e["glow"]}'))
    still.save(f'{OUT}/{name}-still.png'); still.resize((W * 6, H * 6), Image.NEAREST).save(f'{OUT}/{name}-still-6x.png')
def mx(W, pts): return {(W - 1 - x, y) for (x, y) in pts}
B = lambda ax=0, ay=1, per=90, ph=0: dict(ax=ax, ay=ay, per=per, ph=ph)

# ================= LANTERN: pilgrim skiff (starter) =================
W, Hh = 80, 100; C = 40
body = Layer(W, Hh)
lant = poly([(34, 30), (46, 30), (49, 38), (49, 52), (46, 59), (34, 59), (31, 52), (31, 38)])
body.put(lant, 'aged')
body.cut(poly([(37, 35), (43, 35), (44, 40), (44, 49), (43, 54), (37, 54), (36, 49), (36, 40)]))   # the window
body.put(rect(33, 27, 46, 29), 'brass'); body.put(rect(35, 25, 44, 26), 'brass')                  # cap
body.put(rect(34, 60, 45, 61), 'brass'); body.put(rect(37, 62, 42, 62), 'brass')                  # foot
body.put(poly([(38, 25), (42, 25), (41, 16), (40, 12), (39, 16)]), 'heart')                        # carved finial
body.crystal((40, 35.5), (40, 54), 6)                                                              # the heart crystal in the window
for y in (36, 53): body.put(rect(37, y, 42, y), 'brass')                                           # window clasps
body.put(rect(30, 49, 31, 53), 'brass'); body.put(mx(W, rect(30, 49, 31, 53)), 'brass')            # small brass verniers (tech)
body.carve(line_pts((33, 40), (33, 50)) | line_pts((46, 40), (46, 50)), CIR, node={(33, 40), (33, 50), (46, 40), (46, 50)})
body.carve(ring_pts(40, 18, 1.6), SIG)
body.carve({(35, 57), (36, 57), (37, 57), (42, 57), (43, 57), (44, 57)}, SIG, node={(40, 57), (39, 57)})
tip = Layer(W, Hh); tip.crystal((40, 4), (40, 11), 3)
wl = Layer(W, Hh); wing = poly([(27, 33), (23, 37), (19, 46), (20, 56), (24, 58), (27, 50), (28, 41)])
wl.put(wing, 'heart'); wl.carve(ring_pts(24, 46, 2.2), SIG, node={(24, 46), (23, 45)}); wl.carve(line_pts((24, 50), (23, 55)), SIG)
wr = Layer(W, Hh); wr.put(mx(W, wing), 'heart'); wr.carve(mx(W, ring_pts(24, 46, 2.2)), SIG, node=mx(W, {(24, 46), (23, 45)})); wr.carve(mx(W, line_pts((24, 50), (23, 55))), SIG)
cen = Layer(W, Hh); cen.put(ellipse(40, 70, 3.2, 3.2), 'brass'); cen.detail({(39, 69), (41, 69), (40, 71)}, hx('3a2410')); cen.put(rect(39, 66, 40, 66), 'brass')
ship('lantern', W, Hh, {
    'wl': (wl, B(0, 1, 70, 0)), 'wr': (wr, B(0, 1, 70, 1.7)), 'body': (body, B(0, 0)), 'tip': (tip, B(0, 1.5, 60, .5)), 'cen': (cen, B(1.2, 0, 80, 0))},
    [dict(t='ring', x=40, y=19, rx=12, ry=4, job='flight', spd=1),
     dict(t='chain', x=40, y=63, to='cen', ey=66),
     dict(t='flame', x=40, y=74, w=5, len=8, layer='cen', wake='beads'),
     dict(t='ribbon', x=34, y=60, len=22, ph=0), dict(t='ribbon', x=45, y=60, len=18, ph=2),
     dict(t='motes', x=37, y=55, w=6)])

# ================= TAPROOT: miner =================
W, Hh = 84, 104; tr = Layer(W, Hh)
trunk = set()
for y in range(30, 74):
    l = 31 + round(2.2 * math.sin(y / 3.3) + math.sin(y / 1.7)) + (1 if y > 66 else 0) + (y - 68) // 2 * (y > 68)
    r = 49 + round(2.0 * math.sin(y / 4.1 + 1) + math.sin(y / 2.3)) - (y - 68) // 2 * (y > 68)
    trunk |= {(x, y) for x in range(l, r + 1)}
tr.put(trunk, 'bark')
tr.put(path([(34, 33), (31, 26), (27, 19), (28, 12), (32, 8)], 4), 'bark')                          # left root prong, long, curling in
tr.put(path([(46, 33), (49, 26), (51, 20), (49, 15)], 4), 'bark')                                  # right root prong, short
tr.put(ellipse(40, 47, 5.5, 7.5), 'heart'); tr.carve(ring_pts(40, 47, 4.2), SIG, node={(40, 43), (40, 51), (36, 47), (44, 47)})
tr.carve(line_pts((40, 44), (40, 50)), SIG)                                                         # the seam mark: mining
tr.crystal((33, 9), (35, 4), 3); tr.crystal((49, 15), (52, 10), 3)                                 # crystal tips on the prongs
tr.crystal((34, 52), (19, 40), 7); tr.crystal((34, 57), (20, 60), 5); tr.crystal((34, 45), (25, 33), 5)  # geode growing out of the bark
tr.put(rect(50, 52, 57, 54), 'brass'); tr.put(rect(55, 38, 58, 51), 'steel')                       # brass bracket and a cutting laser (tech)
tr.detail({(56, 38), (57, 38)}, CIR['m']); tr.put(rect(54, 46, 54, 49), 'brass')
tr.carve(line_pts((45, 58), (45, 66)) | line_pts((45, 66), (42, 69)), CIR, node={(45, 58), (42, 69)})
tr.carve(line_pts((35, 58), (36, 64)), CIR, node={(36, 64)})
# --- the takeover: iron grafted onto the living wood ---
for yb in (37, 63):                                                                                # riveted iron bands clamped round the trunk
    band = {(x, y) for (x, y) in trunk if yb <= y <= yb + 1}; tr.put(band, 'iron')
    tr.rivets({(x, yb) for (x, y) in band if y == yb and x % 4 == 1})
tr.put(poly([(46, 41), (51, 40), (52, 57), (46, 58)]), 'iron'); tr.rivets({(47, 42), (50, 42), (47, 56), (51, 56)})   # a plate bolted over a wound in the bark
tr.detail({(49, 47), (49, 48), (50, 50)}, RUST)
tr.put(rect(36, 30, 44, 35), 'iron'); tr.put(rect(38, 31, 42, 33), 'glass'); tr.rivets({(36, 30), (44, 30), (36, 35), (44, 35)})   # a pilot's cab sunk into the crown
for (cx, cy) in ((29, 21), (31, 27), (50, 22), (48, 28)): tr.put(rect(cx - 2, cy - 1, cx + 2, cy), 'iron')               # iron collars up the prongs
tr.put(rect(34, 70, 46, 75), 'iron'); tr.put(rect(36, 76, 44, 78), 'iron'); tr.detail({(x, 78) for x in range(37, 44)}, hx('15191f'))   # a ship's engine bolted into the roots
tr.rivets({(35, 71), (45, 71), (35, 74), (45, 74)})
tr.detail({(37, 72), (38, 73), (39, 74), (43, 71), (42, 72), (41, 73)}, MAT['bark'][1])         # roots growing back over the engine
tr.put(path([(32, 60), (31, 66), (34, 70)], 2), 'brass')                                           # pipe from the geode to the engine
tr.put(path([(52, 46), (55, 46)], 2), 'iron')                                                      # the laser bracket taps the plate
tr.put(rect(50, 52, 59, 55), 'iron'); tr.put(rect(55, 34, 59, 51), 'steel'); tr.put(rect(56, 31, 58, 33), 'iron'); tr.detail({(56, 34), (57, 34), (58, 34)}, CIR['m'])
fl = Layer(W, Hh); fl.crystal((63, 26), (64, 17), 4); fl.put(rect(62, 27, 65, 27), 'brass')
lf = Layer(W, Hh); lf.put(poly([(16, 60), (21, 63), (19, 68), (14, 66)]), 'aged'); lf.carve({(18, 64), (17, 65)}, SIG)
ship('taproot', W, Hh, {'body': (tr, B(0, 0)), 'fl': (fl, B(0, 1.5, 75, 0)), 'lf': (lf, B(.8, 1, 95, 2))},
    [dict(t='ring', x=40, y=15, rx=8, ry=3, job='mining', spd=1.3),
     dict(t='roots', pts=[[33, 72], [35, 77], [45, 77], [47, 72]], len=22),
     dict(t='flame', x=40, y=79, w=7, len=8, wake='beads'),
     dict(t='motes', x=21, y=44, w=8)])

# ================= CLOISTER: hauler =================
W, Hh = 100, 104; dk = Layer(W, Hh)
deck = poly([(30, 34), (70, 34), (74, 38), (74, 66), (70, 70), (30, 70), (26, 66), (26, 38)])
dk.put(deck, 'heart', 'h')
for y in range(38, 68, 4): dk.detail({(x, y) for x in range(27, 74) if (x, y) in deck}, MAT['heart'][3])   # plank seams
dk.put(ellipse(37, 46, 9, 9), 'aged'); dk.cut(ellipse(37, 46, 5.5, 5.5))                         # an open round shrine
dk.carve(ring_pts(37, 46, 7.3), SIG, node={(37, 38), (37, 53), (29, 46), (44, 46)})
dk.crystal((37, 38.5), (37, 54), 6)                                                                # its great crystal
for i, (cx, cy) in enumerate([(51, 39), (61, 39), (51, 50), (61, 50)]):                           # banded cargo chests
    dk.put(rect(cx, cy, cx + 7, cy + 7), 'aged'); dk.put(rect(cx, cy + 3, cx + 7, cy + 3), 'brass'); dk.detail({(cx + 3, cy + 3), (cx + 4, cy + 3)}, CIR['m'])
dk.put(ellipse(36.5, 62.5, 3, 3), 'brass'); dk.detail({(36, 62)}, hx('3a2410'))                     # the bell
dk.put(rect(34, 71, 39, 74), 'brass'); dk.put(rect(60, 71, 65, 74), 'brass')                      # brass drives (tech)
dk.carve(ring_pts(56, 63, 3.2), SIG, node={(56, 63)}); dk.carve(line_pts((45, 63), (52, 63)) | line_pts((60, 63), (70, 63)), SIG)
dk.carve(line_pts((28, 55), (28, 66)), CIR, node={(28, 55), (28, 66)})
pil = {}
for k, (x, y) in enumerate([(19, 30), (80, 30), (19, 62), (80, 62)]):
    L = Layer(W, Hh); L.crystal((x, y), (x, y + 13), 5); L.put(rect(x - 2, y + 14, x + 2, y + 14), 'brass'); pil[f'p{k}'] = (L, B(0, 1.5, 80, k * 1.3))
dk.cut(poly([(26, 60), (34, 70), (26, 70)])); dk.cut(poly([(64, 34), (74, 34), (74, 42)]))         # broken corners...
pa = Layer(W, Hh); pa.put(poly([(25, 73), (33, 76), (31, 80), (24, 77)]), 'heart', 'h')             # ...whose planks still float alongside
pb = Layer(W, Hh); pb.put(poly([(64, 26), (72, 28), (72, 31), (65, 30)]), 'heart', 'h')
pil['pa'] = (pa, B(.6, 1.2, 110, .4)); pil['pb'] = (pb, B(.6, 1.2, 95, 2.2))
ship('cloister', W, Hh, dict(**{'body': (dk, B(0, 0))}, **pil),
    [dict(t='ring', x=50, y=52, rx=40, ry=12, job='flight', spd=.6),
     dict(t='flame', x=37, y=75, w=6, len=7, wake='beads'), dict(t='flame', x=63, y=75, w=6, len=7, wake='beads'),
     dict(t='ribbon', x=30, y=53, len=26, ph=1), dict(t='ribbon', x=44, y=53, len=20, ph=3)])

# ================= VIGIL: warship, lopsided on purpose =================
W, Hh = 100, 112; vg = Layer(W, Hh)
vg.put(poly([(50, 14), (54, 30), (55, 50), (54, 74), (51, 84), (47, 84), (45, 74), (44, 50), (45, 30)]), 'heart')   # the spire
for y in (34, 58, 76): vg.put({(x, y) for x in range(43, 57) if (x, y - 1) in vg.lab or (x, y + 1) in vg.lab}, 'brass')
vg.put(path([(55, 47), (64, 49), (72, 47)], 3), 'aged')                                            # the gun arm
vg.put(rect(69, 43, 75, 50), 'brass'); vg.put(rect(71, 30, 73, 42), 'steel'); vg.detail({(71, 30), (72, 30), (73, 30)}, hx('26313e'))   # gun (tech)
vg.put(path([(44, 66), (37, 70), (33, 76)], 2), 'aged'); vg.crystal((33, 77), (31, 85), 3)         # a short arm holding a lamp crystal
vg.carve(line_pts((49, 20), (49, 30)) | line_pts((49, 38), (49, 54)) | line_pts((49, 62), (49, 72)), SIG, node={(49, 24), (49, 44), (49, 50), (49, 68)})
vg.carve(ring_pts(49.5, 46, 2.6), SIG); vg.carve({(47, 82), (50, 82)}, CIR)
vg.crystal((50, 3), (50, 12), 3)
bl = Layer(W, Hh); bl.crystal((30, 24), (36, 66), 8)                                               # the floating crystal blade
bl.carve({(31, 40), (32, 44), (33, 48)}, SIG)
cl = Layer(W, Hh); cl.put(ellipse(44, 93, 3, 3), 'brass'); cl.detail({(43, 92), (45, 92)}, hx('3a2410'))
cr = Layer(W, Hh); cr.put(ellipse(55, 95, 3, 3), 'brass'); cr.detail({(54, 94), (56, 94)}, hx('3a2410'))
ship('vigil', W, Hh, {'blade': (bl, B(.6, 1.8, 100, 0)), 'body': (vg, B(0, 0)), 'cl': (cl, B(1.2, 0, 70, 0)), 'cr': (cr, B(1.2, 0, 85, 2))},
    [dict(t='ring', x=50, y=8, rx=8, ry=3, job='weapon', spd=1.4),
     dict(t='shards', x=50, y=50, rx=30, ry=9, n=5, spd=1),
     dict(t='chain', x=47, y=84, to='cl', ey=90), dict(t='chain', x=52, y=84, to='cr', ey=92),
     dict(t='flame', x=44, y=97, w=5, len=7, layer='cl', wake='beads'), dict(t='flame', x=55, y=99, w=5, len=7, layer='cr', wake='beads'),
     dict(t='conjure', x=72, y=27),
     dict(t='ribbon', x=45, y=36, len=30, ph=0)])

# ================= OLDSPIRE: a wizard's tower torn from its hill and refitted to fly =================
W, Hh = 96, 128; C = 48; tw = Layer(W, Hh); m_ = lambda x: W - 1 - x
tw.put(rect(38, 31, 57, 86), 'stone'); tw.cyl(38, 57)                                              # the tower, lying along its flight
tw.put(poly([(47.5, 7), (49, 9), (60, 31), (35, 31), (46, 9)]), 'slate'); tw.cyl(35, 60)          # its slate cone is the prow
tw.put(rect(36, 30, 59, 31), 'heart')                                                              # wooden eaves
tw.put(rect(44, 17, 51, 24), 'heart'); tw.cut(rect(45, 18, 50, 23)); tw.crystal((47.5, 17.5), (47.5, 23.5), 6)   # the dormer and the old orb
tw.put(rect(47, 2, 48, 7), 'iron'); tw.put({(46, 3), (49, 3), (45, 4), (50, 4)}, 'iron')        # weathervane
for (wx, wy) in ((42, 38), (51, 50), (42, 62), (51, 74)):                                          # arrow-slit windows
    tw.put(rect(wx, wy, wx + 1, wy + 4), 'iron'); tw.detail({(wx, wy + 1), (wx + 1, wy + 1), (wx, wy + 2), (wx + 1, wy + 2), (wx, wy + 3), (wx + 1, wy + 3)}, hx('15191f'))
    tw.carve({(wx, wy + 2), (wx + 1, wy + 3)}, SIG, node={(wx + 1, wy + 2)})
tw.put(rect(35, 45, 60, 47), 'heart', 'h'); tw.put({(x, 45) for x in range(35, 61, 3)}, 'iron')  # the old balcony
tw.carve({(x, 58) for x in range(39, 57)} | {(x, 72) for x in range(39, 57)}, SIG, node={(41, 58), (47, 58), (53, 58), (44, 72), (50, 72)})   # sigil bands
# the refit: iron ribs, a bolted bridge, a gun on scaffolding, pipes, engines clamped to the torn foundation
for rx_ in (39, 56):
    tw.put(rect(rx_, 32, rx_, 86), 'iron'); tw.rivets({(rx_, y) for y in range(34, 86, 5)})
tw.put(rect(60, 50, 69, 61), 'iron'); tw.put(rect(64, 52, 68, 56), 'glass'); tw.put(rect(57, 53, 60, 58), 'iron')
tw.rivets({(60, 50), (69, 50), (60, 61), (69, 61), (62, 59), (66, 59)}); tw.detail({(61, 60), (62, 61)}, RUST)
tw.put(path([(37, 40), (31, 40)], 2) | path([(37, 44), (31, 42)], 1), 'iron')                    # scaffold arm
tw.put(rect(24, 36, 31, 44), 'iron'); tw.put(rect(26, 24, 28, 35), 'steel'); tw.rivets({(24, 36), (31, 36), (24, 44), (31, 44)})
tw.put(path([(62, 62), (62, 84), (58, 88)], 2), 'brass')                                           # steam pipe from the engines to the bridge
earth = poly([(35, 86), (61, 86), (64, 90), (60, 95), (52, 97), (43, 97), (34, 94), (32, 89)])
tw.put(earth, 'earth'); tw.put(rect(40, 90, 43, 92), 'stone'); tw.put(rect(52, 88, 54, 90), 'stone')   # the hill it was torn from, rocks and all
tw.put(rect(34, 96, 62, 99), 'iron'); tw.rivets({(x, 96) for x in range(35, 62, 4)})              # clamp frame across the foundation
for nx_ in (38, 52):                                                                               # two big engines
    tw.put(rect(nx_, 100, nx_ + 6, 105), 'iron'); tw.detail({(x, 105) for x in range(nx_ + 1, nx_ + 6)}, hx('15191f'))
tw.crystal((47.5, 99.5), (47.5, 106), 3)                                                           # a mana crystal wedged between them
pb_ = {}
for k, (bx, by) in enumerate([(27, 62), (66, 72), (29, 80)]):                                      # loose bricks that never fell
    L = Layer(W, Hh); L.put(rect(bx, by, bx + 5, by + 2), 'stone'); L.detail({(bx + 3, by), (bx + 3, by + 1), (bx + 3, by + 2)} if k != 1 else set(), MAT['stone'][3]); L.carve({(bx + 1, by + 1)}, SIG); pb_[f'b{k}'] = (L, B(.8, 1.5, 70 + k * 13, k * 1.9))
cr_ = Layer(W, Hh); cr_.crystal((60, 10), (62, 2), 4)
ship('oldspire', W, Hh, dict(**{'body': (tw, B(0, 0)), 'cr': (cr_, B(0, 1.5, 80, .7))}, **pb_),
    [dict(t='ring', x=48, y=66, rx=22, ry=6, job='flight', spd=.7),
     dict(t='roots', pts=[[37, 94], [44, 97], [56, 96], [61, 92]], len=14),
     dict(t='flame', x=41.5, y=106, w=6, len=9, wake='beads'), dict(t='flame', x=55.5, y=106, w=6, len=9, wake='beads'),
     dict(t='ribbon', x=36, y=47, len=28, ph=1), dict(t='conjure', x=27, y=21),
     dict(t='motes', x=44, y=24, w=7)])

json.dump(SHIPS, open(f'{OUT}/chantry.json', 'w'))
open(f'{OUT}/chantry-data.js', 'w').write('window.CHANTRY = ' + json.dumps(SHIPS) + ';\n')
print([s['id'] for s in SHIPS])
