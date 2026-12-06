# MAGITECH concept sketches: today's BELTBORN sprites with a magic layer drawn on top.
# Concept art only (never enters the game atlas). Usage: python3 -I magitech.py <repo root> <out dir>
import json, sys, random, os, math
from PIL import Image, ImageDraw
ROOT, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
A = ROOT + '/public/assets/'
FR = json.load(open(A + 'sprites.json'))['frames']
ATLAS = Image.open(A + 'sprites.png').convert('RGBA')
def sprite(sid):
    f = FR[sid]['frame']; return ATLAS.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
def hx(h): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)

# Owner's look for magic (2026-12-06): blue-violet hues, drifting motes, geometric circles, prismatic glints, crystals.
# Enemies (owner): red and green. Red Wake magic is red, scavenger magic is green. Only clean magic gets prismatic glints.
CLEAN = dict(d=hx('241a5c'), m=hx('5a4ae0'), l=hx('8fa0ff'), w=hx('eef0ff'), c=hx('7fd8ff'), cd=hx('3a5ad0'), g=hx('8fa0ff'), gl=hx('eef0ff'), prism=[hx('ff9ad5'), hx('7ff0ff'), hx('fff3a0')])
RED = dict(d=hx('5c0f1e'), m=hx('d8283c'), l=hx('ff7a7a'), w=hx('ffe0dc'), c=hx('ffb08a'), cd=hx('8a2a20'), g=hx('ff7a7a'), gl=hx('ffe0dc'), prism=[])
GREEN = dict(d=hx('103d1c'), m=hx('2fae4a'), l=hx('8af27a'), w=hx('e8ffd8'), c=hx('d8ff6a'), cd=hx('2a6a20'), g=hx('8af27a'), gl=hx('e8ffd8'), prism=[])
STOLE = RED
CLAMP = hx('a7bbc4'); CLAMPD = hx('47596b')
# Shapes mean jobs (owner, 2026-12-06): square = flight, triangle = weapons, hexagon = wards, a line through the circle = mining (the seam)
SIDES = {'flight': 4, 'weapon': 3, 'ward': 6}
TEAL = {hx('235f67'): 'd', hx('398b89'): 'm', hx('74c5b3'): 'l', hx('c2f1da'): 'w'}
OUTL = hx('080d19')
PAD, PADB = 8, 14

class Ship:
    def __init__(s, sid, pal):
        base = sprite(sid); s.w, s.h = base.size; s.pal = pal
        s.im = Image.new('RGBA', (s.w + 2 * PAD, s.h + PAD + PADB), (0, 0, 0, 0)); s.im.alpha_composite(base, (PAD, PAD))
        s.fx = Image.new('RGBA', s.im.size, (0, 0, 0, 0))  # glow layer drawn under the hull
        s.top = Image.new('RGBA', s.im.size, (0, 0, 0, 0))  # sparks and rings drawn over it
        s.px = s.im.load()
    def get(s, x, y): return s.px[x + PAD, y + PAD]
    def put(s, x, y, c, layer=None):
        L = (layer or s.im).load(); X, Y = x + PAD, y + PAD
        if 0 <= X < s.im.width and 0 <= Y < s.im.height: L[X, Y] = c
    def glass(s):
        for y in range(s.h):
            for x in range(s.w):
                k = TEAL.get(s.get(x, y))
                if k: s.put(x, y, s.pal[k])
    def remap(s, rect, mapping):
        x0, y0, x1, y1 = rect
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                c = s.get(x, y)
                if c[3] and c[:3] in mapping: s.put(x, y, s.pal[mapping[c[:3]]] if isinstance(mapping[c[:3]], str) else mapping[c[:3]])
    def engines(s):
        """bottom engine runs: columns whose lowest opaque pixel is in the last 3 rows"""
        low = []
        for x in range(s.w):
            ys = [y for y in range(s.h) if s.get(x, y)[3]]
            low.append(max(ys) if ys else -1)
        runs, cur = [], []
        for x, y in enumerate(low):
            if y >= s.h - 3: cur.append(x)
            elif cur: runs.append(cur); cur = []
        if cur: runs.append(cur)
        return [(r[0], r[-1], max(low[x] for x in r)) for r in runs if len(r) >= 3]
    def plume(s, x0, x1, yb, length, wobble=0, seed=1):
        rnd = random.Random(seed); P = s.pal
        ramp = [P['w'], P['c'], P['c'], P['l'], P['m'], P['m'], P['d'], P['d']]
        cx = (x0 + x1) / 2; half = max(1, (x1 - x0) / 2 - 1)
        for t in range(length):
            f = t / max(1, length - 1); wdt = half * (1 - f * 0.8)
            off = rnd.choice((-1, 0, 0, 1)) * wobble if t > 2 else 0
            for x in range(int(cx - wdt - 0.5), int(cx + wdt + 1.5)):
                edge = abs(x + 0.5 - cx) / (wdt + 0.6)
                idx = min(len(ramp) - 1, int(f * 5 + edge * 3))
                c = ramp[idx]; a = int(255 * (1 - f) ** 0.7 * (1 - 0.35 * edge))
                if a > 30: s.put(x + off, yb + 1 + t, (c[0], c[1], c[2], a), s.fx)
    def ring(s, cx, cy, rx, ry, col, dash=2):
        n = int(6.3 * max(rx, ry) * 1.6); seen = set()
        for i in range(n):
            import math
            a = i / n * 6.2832; x = round(cx + rx * math.cos(a)); y = round(cy + ry * math.sin(a))
            if (x, y) in seen: continue
            seen.add((x, y))
            if (len(seen) // dash) % 2 == 0: s.put(x, y, col, s.top)
    def shard(s, x, y, h, up=True, crack=False):
        P = s.pal; d = -1 if up else 1
        for t in range(h):
            s.put(x, y + d * t, P['w'] if t == h - 1 else P['l'])
            s.put(x + 1, y + d * t, P['m'] if t < h - 1 else (0, 0, 0, 0))
        s.put(x, y + d * h, P['c'] if not crack else P['w'], s.top)
        if crack: s.put(x + 1, y + d * (h // 2), P['w'])
    def sparks(s, cx, cy, r, n, seed=3):
        rnd = random.Random(seed)
        for _ in range(n):
            x = cx + rnd.randint(-r, r); y = cy + rnd.randint(-r, r)
            if not s.get(x, y)[3] if 0 <= x < s.w and 0 <= y < s.h else True:
                s.put(x, y, rnd.choice((s.pal['w'], s.pal['c'], s.pal['l'])), s.top)
    def halo(s, rect, col, alpha=90):
        """soft 1px glow around opaque pixels inside rect"""
        x0, y0, x1, y1 = rect
        for y in range(y0 - 1, y1 + 2):
            for x in range(x0 - 1, x1 + 2):
                if 0 <= x < s.w and 0 <= y < s.h and s.get(x, y)[3]: continue
                near = any(0 <= x + a < s.w and 0 <= y + b < s.h and x0 <= x + a <= x1 and y0 <= y + b <= y1 and s.get(x + a, y + b)[3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                if near: s.put(x, y, (col[0], col[1], col[2], alpha), s.fx)
    def sigil(s, cx, cy, r, job, broken=0.0, seed=4, rot=0.0):
        P = s.pal; rnd = random.Random(seed); L = s.top
        pts = set()
        for i in range(int(r * 8) + 8):
            a = i / (int(r * 8) + 8) * 2 * math.pi; pts.add((round(cx + r * math.cos(a)), round(cy + r * math.sin(a))))
        for (x, y) in pts:
            if rnd.random() >= broken: s.put(x, y, P['l'][:3] + (215,), L)
        for i in range(4 if job != 'ward' else 6):  # tick marks just outside the ring
            a = rot + i / (4 if job != 'ward' else 6) * 2 * math.pi
            if rnd.random() >= broken: s.put(round(cx + (r + 1.4) * math.cos(a)), round(cy + (r + 1.4) * math.sin(a)), P['w'], L)
        if job == 'mining':
            for t in range(-r + 1, r):
                if rnd.random() >= broken: s.put(cx + t, cy, P['m'][:3] + (220,), L)
        else:
            n = SIDES[job]; v = [(cx + (r - 1.2) * math.cos(rot - math.pi / 2 + k * 2 * math.pi / n), cy + (r - 1.2) * math.sin(rot - math.pi / 2 + k * 2 * math.pi / n)) for k in range(n)]
            for k in range(n):
                (x0, y0), (x1, y1) = v[k], v[(k + 1) % n]; steps = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
                for t in range(steps + 1):
                    if rnd.random() >= broken: s.put(round(x0 + (x1 - x0) * t / steps), round(y0 + (y1 - y0) * t / steps), P['m'][:3] + (230,), L)
        for i, c in enumerate(P['prism'][:2]):  # prismatic glint on two ticks
            a = rot + (i * 2 + 1) * math.pi / 4; s.put(round(cx + (r + 1.4) * math.cos(a)), round(cy + (r + 1.4) * math.sin(a)), c, L)
    def motes(s, x0, x1, y0, y1, n, seed=9):
        P = s.pal; rnd = random.Random(seed)
        for _ in range(n):
            x = rnd.randint(x0, x1); y = rnd.randint(y0, y1); f = (y - y0) / max(1, y1 - y0)
            if 0 <= x < s.w and 0 <= y < s.h and s.get(x, y)[3]: continue
            c = rnd.choice([P['l'], P['l'], P['w'], P['m']] + P['prism'][:1])
            s.put(x, y, c[:3] + (int(240 * (1 - 0.75 * f)),), s.top)
    def gem(s, x, y, h, crack=False):
        """a faceted crystal standing up from (x, y): light face, dark facet, white glint, metal clasps at its foot"""
        P = s.pal
        for t in range(h):
            s.put(x, y - t, P['l'] if t < h - 1 else P['w']); s.put(x + 1, y - t, P['m'] if t < h - 1 else P['l'])
        s.put(x, y - h, P['w'], s.top); s.put(x + 1, y - h + 1, P['d'])
        if P['prism']: s.put(x + 1, y - h, P['prism'][1], s.top)
        s.put(x - 1, y, CLAMP); s.put(x + 2, y, CLAMPD)
        if crack: s.put(x, y - h // 2, P['w']); s.put(x + 1, y - h // 2 + 1, P['w'])
    def float_gem(s, x, y):
        P = s.pal; s.put(x, y, P['w'], s.top); s.put(x, y + 1, P['l'], s.top); s.put(x + 1, y + 1, P['m'], s.top); s.put(x, y + 2, P['m'], s.top)
        if P['prism']: s.put(x + 1, y, P['prism'][0][:3] + (200,), s.top)
    def done(s):
        out = Image.new('RGBA', s.im.size, (0, 0, 0, 0)); out.alpha_composite(s.fx); out.alpha_composite(s.im); out.alpha_composite(s.top); return out

def before(sid):
    b = sprite(sid); o = Image.new('RGBA', (b.width + 2 * PAD, b.height + PAD + PADB), (0, 0, 0, 0)); o.alpha_composite(b, (PAD, PAD)); return o

ships = {}
# --- Kestrel: survey-miner; its twin nose prongs become a tuning fork for ore-song
k = Ship('ship.kestrel.base', CLEAN)
k.glass()
for r in ((14, 4, 16, 5), (14, 8, 16, 11), (24, 9, 26, 12), (2, 34, 6, 37), (34, 34, 38, 37)):
    k.remap(r, {OUTL[:3]: 'm', (226, 173, 88): 'w', (186, 123, 56): 'l'})
k.put(14, 1, CLEAN['l']); k.put(15, 1, CLEAN['m']); k.gem(14, 0, 3); k.gem(25, 6, 2)
k.done().save(f'{OUT}/kestrel-body.png'); print('kestrel engines', k.engines())
k.float_gem(-4, 22); k.float_gem(42, 28)
for x0, x1, yb in k.engines(): k.plume(x0, x1, yb, 8 if x1 - x0 > 8 else 5, seed=x0)
for i, x in enumerate(range(16, 25)):              # the fork humming
    y = round(-4 + (x - 16) * 0.6 - 2.2 * math.sin((x - 16) / 8 * math.pi))
    if i % 2 == 0: k.put(x, y, CLEAN['l'][:3] + (210,), k.top)
k.motes(0, 40, 46, 61, 16, seed=2)
ships['kestrel'] = ('ship.kestrel.base', k.done())

# --- Pipit: courier; light feathers along the wings let it glide with the engines off
p = Ship('hull.vela.pipit', CLEAN)
p.glass()
for y in range(15, 31):
    a = int(255 * (1 - (y - 15) / 26))
    for x, c in ((1, 'l'), (0, 'm'), (26, 'l'), (27, 'm')): p.put(x, y, CLEAN[c][:3] + (a if c == 'l' else a // 2,), p.fx)
for t in range(10):
    a = int(170 * (1 - t / 10))
    for x in (0, 1, 26, 27): p.put(x, 31 + t, CLEAN['m'][:3] + (a,), p.fx)
p.gem(13, 2, 2)
p.done().save(f'{OUT}/pipit-body.png'); print('pipit engines', p.engines())
for x0, x1, yb in p.engines(): p.plume(x0, x1, yb, 6, seed=x0)
p.float_gem(-5, 12); p.float_gem(30, 18)
p.motes(-2, 30, 32, 49, 14, seed=4)
ships['pipit'] = ('hull.vela.pipit', p.done())

# --- Burro: cargo skiff; a lightening crystal in every crate takes weight off the hold
b = Ship('hull.union.burro', CLEAN)
b.glass()
for r in ((5, 13, 17, 31), (22, 13, 34, 31)):
    b.remap(r, {(129, 80, 46): 'w', (112, 136, 154): 'm'})
b.halo((4, 13, 35, 31), CLEAN['l'], 70)
b.put(16, 4, CLEAN['l']); b.put(21, 4, CLEAN['l']); b.gem(16, 3, 2); b.gem(21, 3, 2)
b.done().save(f'{OUT}/burro-body.png'); print('burro engines', b.engines())
b.float_gem(-4, 8); b.float_gem(42, 20)
for x0, x1, yb in b.engines(): b.plume(x0, x1, yb, 6, seed=x0)
b.motes(0, 40, 42, 57, 14, seed=6)
ships['burro'] = ('hull.union.burro', b.done())

# --- Gnat (scavengers, green): a cracked crystal lashed to its pod; it blink-hops and leaves a ghost
g = Ship('hull.ragline.gnat', GREEN)
g.glass()
g.gem(2, 16, 6, crack=True); g.gem(5, 15, 3); g.halo((1, 9, 6, 16), GREEN['m'], 120)
ghost = sprite('hull.ragline.gnat')
gl = Image.new('RGBA', g.im.size, (0, 0, 0, 0)); gp = gl.load(); gs = ghost.load()
for y in range(ghost.height):
    for x in range(ghost.width):
        if gs[x, y][3] and (x + y) % 2 == 0: gp[x + PAD - 6, y + PAD + 5] = GREEN['m'][:3] + (70,)
gl.alpha_composite(g.fx); g.fx = gl
for x0, x1, yb in g.engines(): g.plume(x0, x1, yb, 7, wobble=1, seed=7)
g.motes(-6, 18, 18, 38, 14, seed=5)
ships['gnat'] = ('hull.ragline.gnat', g.done())

# --- Red Wake skirmisher (Jackal, red): a hunt mark on its chest (weapon triangle); its rounds lean toward the mark
j = Ship('hull.ragline.jackal', RED)
j.glass()
j.sigil(22, 22, 4, 'weapon', broken=0.15, seed=3)
j.halo((18, 18, 27, 27), RED['m'], 60)
for x, y in ((1, 2), (2, 1), (12, 1), (13, 2)): j.put(x, y, RED['l'])
j.gem(1, 4, 2, crack=True); j.gem(12, 4, 2, crack=True)
j.done().save(f'{OUT}/jackal-body.png'); print('jackal engines', j.engines())
for x0, x1, yb in j.engines(): j.plume(x0, x1, yb, 7, wobble=1, seed=x0)
j.motes(30, 52, 52, 66, 12, seed=11); j.motes(0, 16, -6, 6, 8, seed=12)
ships['jackal'] = ('hull.ragline.jackal', j.done())

# --- Red Wake missile raider (Sifter, red): seeker marks on every warhead in its rack
f = Ship('hull.ragline.sifter', RED)
f.glass()
f.remap((16, 31, 28, 41), {(201, 111, 63): 'l', (186, 123, 56): 'l', (226, 173, 88): 'w', (38, 49, 62): 'd'})
f.halo((15, 30, 29, 42), RED['m'], 80)
f.sigil(22, 36, 4, 'weapon', broken=0.2, seed=6)
for x0, x1, yb in f.engines(): f.plume(x0, x1, yb, 7, wobble=1, seed=x0)
f.gem(44, 7, 2, crack=True)
f.motes(20, 40, 56, 72, 12, seed=13)
ships['sifter'] = ('hull.ragline.sifter', f.done())

# save each concept at 1x and a before/after pair at 6x
for name, (sid, im) in ships.items():
    im.save(f'{OUT}/{name}-magitech.png')
    bf = before(sid); k6 = 6
    pair = Image.new('RGBA', (bf.width * k6 * 2 + 24, bf.height * k6), (0, 0, 0, 0))
    pair.alpha_composite(bf.resize((bf.width * k6, bf.height * k6), Image.NEAREST), (0, 0))
    pair.alpha_composite(im.resize((im.width * k6, im.height * k6), Image.NEAREST), (bf.width * k6 + 24, 0))
    pair.save(f'{OUT}/{name}-pair.png')
print('ships', list(ships))

# ---------------- weapons sheet ----------------
def tint(im, mapping):
    o = im.copy(); px = o.load()
    for y in range(o.height):
        for x in range(o.width):
            c = px[x, y]
            if c[3] and c[:3] in mapping: px[x, y] = mapping[c[:3]]
    return o
def bbox_core(im): return im.crop(im.getbbox())
C = CLEAN
# 1. turret: square base plate (owner idea), round swivel as a gold rune ring, crystal focus at the muzzle
plate = Image.new('RGBA', (15, 15), (0, 0, 0, 0)); pp = plate.load()
for y in range(15):
    for x in range(15):
        pp[x, y] = OUTL if x in (0, 14) or y in (0, 14) else (hx('70889a') if x == 1 or y == 1 else (hx('26313e') if x == 13 or y == 13 else hx('47596b')))
for x, y in ((2, 2), (12, 2), (2, 12), (12, 12)): pp[x, y] = C['l']
ring = tint(sprite('kit.mount.turret-ring'), {(112, 136, 154): C['m'], (167, 187, 196): C['l'], (71, 89, 107): C['cd'], (38, 49, 62): C['d']})
gun = sprite('kit.module.autocannon')
tur = Image.new('RGBA', (15, 22), (0, 0, 0, 0)); tur.alpha_composite(plate, (0, 7)); tur.alpha_composite(ring, (2, 9))
tur.alpha_composite(gun, (4, 4)); tp = tur.load()
for (x, y, c) in ((7, 3, C['w']), (7, 2, C['l']), (6, 3, C['m']), (8, 3, C['m']), (7, 1, C['prism'][1]), (6, 2, C['prism'][0])): tp[x, y] = c
# 2. side mount per the owner's rule: widest edge on the hull, barrel centred on the far side, crystal focus ring at the muzzle
hullw = Image.new('RGBA', (4, 11), hx('70889a')); hp = hullw.load()
for y in range(11): hp[0, y] = hx('47596b'); hp[3, y] = hx('a7bbc4')
mount = bbox_core(tint(sprite('kit.module.autocannon.base.fore'), {})).transpose(Image.Transpose.ROTATE_270)
barrel = bbox_core(sprite('kit.module.autocannon.barrel')).transpose(Image.Transpose.ROTATE_270)
side = Image.new('RGBA', (22, 11), (0, 0, 0, 0)); side.alpha_composite(hullw, (0, 0)); side.alpha_composite(mount, (4, 3))
side.alpha_composite(barrel, (4 + mount.width, 4)); sp = side.load()
mx = 4 + mount.width + barrel.width
for (x, y, c) in ((mx, 4, C['w']), (mx, 3, C['l']), (mx, 5, C['m']), (mx + 1, 4, C['prism'][1]), (mx - 1, 2, C['m']), (mx - 1, 6, C['m']), (mx + 1, 3, C['prism'][0])): sp[x, y] = c
# 3. missile with a seeker rune on the warhead
mis = Image.new('RGBA', (5, 12), (0, 0, 0, 0)); mp = mis.load()
body = ['.ooo.', 'oWlWo', 'olmlo', 'oWlWo', 'oGGGo', 'oGgGo', 'oGGGo', 'oGgGo', 'oGGGo', 'odGdo', 'o.c.o', '..c..']
key = {'o': OUTL, 'W': C['w'], 'l': C['l'], 'm': C['m'], 'G': hx('70889a'), 'g': hx('a7bbc4'), 'd': hx('47596b'), 'c': C['l']}
for y, row in enumerate(body):
    for x, ch in enumerate(row):
        if ch != '.': mp[x, y] = key[ch]
sheet = Image.new('RGBA', (15 + 22 + 5 + 30, 22), (0, 0, 0, 0))
sheet.alpha_composite(tur, (0, 0)); sheet.alpha_composite(side, (24, 6)); sheet.alpha_composite(mis, (55, 5))
sheet.resize((sheet.width * 8, sheet.height * 8), Image.NEAREST).save(f'{OUT}/weapons-8x.png')
for n, im in (('turret', tur), ('side-mount', side), ('missile', mis)): im.resize((im.width * 8, im.height * 8), Image.NEAREST).save(f'{OUT}/weapon-{n}-8x.png')

# ---------------- mining scene ----------------
rock = sprite('asteroid.carbon.large-rich')
SW = max(90, rock.width + 20); SH = rock.height + 70
scene = Image.new('RGBA', (SW, SH), (0, 0, 0, 0))
rx, ry = (SW - rock.width) // 2, 4
scene.alpha_composite(rock, (rx, ry)); spx = scene.load()
rnd = random.Random(11); x, y = rx + rock.width // 4, ry + rock.height // 3
for t in range(rock.width):  # a humstone vein wandering across the rock
    if not (0 <= x < SW - 1 and 0 <= y < SH - 1): break
    if spx[x, y][3]: spx[x, y] = C['l'] if t % 4 else C['w']
    if spx[x, y + 1][3] and t % 3 == 0: spx[x, y + 1] = C['m']
    x += 1; y += rnd.choice((-1, 0, 0, 1))
kim = ships['kestrel'][1]
kx, ky = (SW - kim.width) // 2, SH - kim.height
scene.alpha_composite(kim, (kx, ky))
fx, fy = kx + PAD + 20, ky + PAD - 3   # centre of the fork
hit = ry + rock.height - 6
for yy in range(hit, fy):
    a = 255 if (yy % 3) else 160
    spx[fx, yy] = C['w'][:3] + (a,); spx[fx - 1, yy] = C['l'][:3] + (120,); spx[fx + 1, yy] = C['m'][:3] + (120,)
for i in range(60):
    ang = i / 60 * 6.2832; xx = round(fx + 7 * math.cos(ang)); yy = round(hit + 7 * math.sin(ang))
    spx[xx, yy] = C['l']
for t in range(-6, 7): spx[fx + t, hit] = C['w'] if t % 3 == 0 else C['m']
for i, c in enumerate(C['prism']): spx[fx - 8 + i * 8, hit - 8 + (i % 2) * 2] = c
rm = random.Random(21)
for _ in range(26):
    xx = fx + rm.randint(-16, 16); yy = hit + rm.randint(-14, 10)
    if not spx[xx, yy][3]: spx[xx, yy] = rm.choice([C['l'], C['w'], C['m']] + C['prism'][:1])[:3] + (rm.randint(120, 240),)
for (xx, yy) in ((fx - 9, hit - 4), (fx + 8, hit - 6), (fx + 11, hit - 2)):  # chips splitting off along the seam
    for a, b in ((0, 0), (1, 0), (0, 1)): spx[xx + a, yy + b] = hx('47596b')
    spx[xx + 1, yy + 1] = C['l']
scene.resize((scene.width * 6, scene.height * 6), Image.NEAREST).save(f'{OUT}/mining-6x.png')
print('weapons and mining done')
