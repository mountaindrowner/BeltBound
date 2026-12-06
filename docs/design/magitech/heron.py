# MAGITECH concept: a new ship (working name Heron). The hull is science; it is lifted and warded by magic;
# its guns are flak with crystal shells. Hand-authored from shapes, mirrored, then auto-outlined and lit from the top left.
# Usage: python3 -I heron.py <out dir>
import sys, os
from PIL import Image
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
def hx(h): return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
OUTL = hx('080d19')
RAMP = {  # region: (shadow, base, light)
    'steel': (hx('47596b'), hx('70889a'), hx('a7bbc4')),
    'dark': (hx('26313e'), hx('47596b'), hx('70889a')),
    'plate': (hx('81502e'), hx('ba7b38'), hx('e2ad58')),
    'barrel': (hx('70889a'), hx('a7bbc4'), hx('dce5ea')),
    'glass': (hx('235f67'), hx('398b89'), hx('74c5b3')),
}
CRY = dict(v=hx('241a5c'), c=hx('5a4ae0'), C=hx('8fa0ff'), w=hx('eef0ff'), p=hx('ff9ad5'), k=hx('7ff0ff'))
W, H = 46, 56; AX = 23  # mirror line between columns 22 and 23
lab = [[None] * W for _ in range(H)]
def put(x, y, r):
    if 0 <= x < W and 0 <= y < H: lab[y][x] = r
def m(x): return W - 1 - x
def rect(x0, y0, x1, y1, r, mirror=True):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            put(x, y, r)
            if mirror: put(m(x), y, r)
def span(y, hw, r):  # a centred row of half-width hw
    for x in range(AX - hw, AX + hw): put(x, y, r)

# hull: a steel spine, narrow armoured prow, broad mid body, tapered tail (no main engines: it is lifted by crystals)
for y in range(0, 52):
    if y < 3: hw = 1
    elif y < 9: hw = 2 + (y - 3) // 2
    elif y < 21: hw = 6
    elif y < 39: hw = 8
    elif y < 47: hw = 8 - (y - 39)
    else: hw = 2
    span(y, hw, 'steel')
rect(17, 10, 18, 19, 'plate'); rect(15, 22, 16, 37, 'plate')          # Union-style armour plates on the flanks
rect(21, 11, 22, 15, 'glass')                                          # cockpit (tech glass)
rect(19, 40, 20, 42, 'dark'); rect(19, 49, 20, 51, 'dark')             # small vernier thrusters only
# flak cannons: mount flush on the prow shoulder (widest edge on the hull), barrel centred on its far face
rect(13, 11, 16, 15, 'dark'); rect(14, 3, 15, 10, 'barrel')
# outrigger arms to the lift crystals
rect(10, 17, 16, 18, 'dark'); rect(9, 34, 14, 35, 'dark')
# crystal cradles (metal clamps either side of each crystal)
rect(3, 15, 3, 20, 'dark'); rect(9, 15, 9, 20, 'dark')
rect(1, 31, 1, 38, 'dark'); rect(9, 31, 9, 38, 'dark')
# dorsal ward emitter: a hexagon frame in steel around a crystal
for (x, y) in ((21, 23), (22, 23), (19, 24), (20, 24), (18, 25), (18, 26), (18, 27), (18, 28), (18, 29), (19, 30), (20, 30), (21, 31), (22, 31)):
    put(x, y, 'dark'); put(m(x), y, 'dark')

crystals = []
def crystal(x0, y0, w, h):  # a long faceted gem, pointed at both ends
    cx = x0 + (w - 1) / 2; pts = []
    for y in range(y0, y0 + h):
        t = (y - y0) / (h - 1); taper = min(t, 1 - t) * 2  # 0 at the tips, 1 in the middle
        hw = max(0.5, (w / 2) * min(1, taper * 1.6))
        for x in range(x0, x0 + w):
            if abs(x + 0.5 - (cx + 0.5)) <= hw: pts.append((x, y))
    crystals.append(pts)
    for (x, y) in pts: put(x, y, 'cry')
crystal(4, 12, 5, 12); crystal(m(8), 12, 5, 12)          # front lift crystals
crystal(2, 28, 7, 15); crystal(m(8), 28, 7, 15)          # rear lift crystals
crystal(20, 25, 6, 6)                                    # ward crystal in the hexagon
crystal(22, 44, 2, 9)                                    # keel crystal at the tail

img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); px = img.load()
def L(x, y): return lab[y][x] if 0 <= x < W and 0 <= y < H else None
for y in range(H):
    for x in range(W):
        r = L(x, y)
        if r is None or r == 'cry': continue
        sh, base, li = RAMP[r]
        if L(x, y - 1) != r or L(x - 1, y) != r: c = li
        elif L(x, y + 1) != r or L(x + 1, y) != r: c = sh
        else: c = base
        px[x, y] = c
# panel seams and bolts on the hull
for x in range(AX - 8, AX + 8):
    if L(x, 21) == 'steel': px[x, 21] = RAMP['steel'][0]
    if L(x, 38) == 'steel': px[x, 38] = RAMP['steel'][0]
for (x, y) in ((19, 33), (26, 33), (17, 8), (28, 8)):
    if L(x, y) == 'steel': px[x, y] = RAMP['steel'][2]
# crystals: left facet light, right facet deep, a white ridge, dark lower edge, one prismatic glint
for pts in crystals:
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    cx = (x0 + x1) / 2; S = set(pts)
    for (x, y) in pts:
        c = CRY['C'] if x <= cx - 0.5 else CRY['c']
        if (x + 1, y) not in S or (x, y + 1) not in S: c = CRY['v'] if x > cx else CRY['c']
        if (x - 1, y) not in S and y < y0 + (y1 - y0) * 0.6: c = CRY['C']
        if abs(x - (cx - 0.5)) < 0.6 and y < y0 + (y1 - y0) * 0.45: c = CRY['w']
        px[x, y] = c
    px[x0 + (x1 - x0) // 2, y0] = CRY['w']
    gx = x1; gy = y0 + (y1 - y0) // 3
    if (gx, gy) in S: px[gx, gy] = CRY['p']
# flak barrels: a crystal band and a dark muzzle
for x in (14, 15, m(14), m(15)):
    px[x, 6] = CRY['c']; px[x, 3] = RAMP['dark'][0]
# auto outline
out = Image.new('RGBA', (W + 2, H + 2), (0, 0, 0, 0)); out.alpha_composite(img, (1, 1)); op = out.load()
for y in range(H + 2):
    for x in range(W + 2):
        if op[x, y][3]: continue
        if any(0 <= x + a < W + 2 and 0 <= y + b < H + 2 and op[x + a, y + b][3] and op[x + a, y + b] != OUTL for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            op[x, y] = OUTL
out.save(f'{OUT}/heron.png')
out.resize((out.width * 8, out.height * 8), Image.NEAREST).save(f'{OUT}/heron-8x.png')
print('heron', out.size)
