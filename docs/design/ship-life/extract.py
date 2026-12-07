"""Ship Life v2: cut each showcased hull into its own moving parts (read-only use of public/assets).

Run `npm run art:compile` first, then from the repository root:
    python3 -I docs/design/ship-life/extract.py

Writes docs/design/ship-life/sprites/*.png and docs/design/ship-life/ships-data.js. Deterministic and offline.

v2 (owner, 2026-12-07: the ship itself moves, no add-ons): the page no longer swaps whole pre-baked pose frames.
Each hull's compiled rest sprite is cut into layers, one per real part of its drawing (the Kestrel's outrigger pods,
nozzle bells, vent caps, tool forks and ochre plates; the Needle's nacelles, fin tips, pylons and sensor spike; the
Manta's wings, barbels, siphons and tail; the Taproot's prongs, geode crystals, bolted plate, cutting laser and engine),
so the page can move every part on its own. Every pixel goes to exactly one layer; what is left is the core. The rects
come from the recipe's own `anim` parts where it has them (art/recipes/hulls/*.json) and from the recipe's rows for
the rest. A stage-2 damaged copy of every layer is baked from the registry's scorch map (as src/render/ship-fx-layer.ts
hullTexture does). The Chantry Taproot is the concept body from docs/design/magitech/chantry, snapped to the palette;
its floating shard and floating lump layers are not used (they read as add-ons).
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'design', 'ship-life')
ASSETS = os.path.join(ROOT, 'public', 'assets')

SHIPS = [('kestrel', 'hull.union.kestrel'), ('needle', 'hull.vela.needle'), ('manta', 'hull.pelagi.manta')]

# Parts in priority order: a pixel belongs to the first part whose rects hold it and whose filter accepts it.
# rects are inclusive sprite-pixel boxes (x0, y0, x1, y1). mirror: the partner part, mirrored across the sprite.
# ramps: only pixels of these palette ramps. z: draw order (core is 0; lower is drawn first).
PARTS = {
    'kestrel': [
        # The recipe's `fork` part (rect [13,1,4,8], under the core) with its outline.
        {'id': 'forkL', 'rects': [(12, 0, 17, 8)], 'mirror': 'forkR', 'z': -1},
        # The top cap of each outrigger: it lifts a pixel to open the brake vent (the recipe's brake ports sit here).
        {'id': 'capL', 'rects': [(0, 17, 7, 19)], 'mirror': 'capR', 'z': 3},
        # The nozzle bell at the foot of each outrigger: it flares open under thrust.
        {'id': 'nozL', 'rects': [(0, 38, 7, 41)], 'mirror': 'nozR', 'z': 2},
        # The two strut pairs that carry the outriggers: they follow the pods halfway.
        {'id': 'strutL', 'rects': [(7, 22, 8, 23), (7, 31, 8, 32)], 'ramps': ['steel'], 'mirror': 'strutR', 'z': 1},
        # The recipe's `arm` part (rect [0,18,7,24]): the outrigger pod.
        {'id': 'podL', 'rects': [(0, 17, 6, 41), (7, 17, 7, 41)], 'mirror': 'podR', 'z': 1, 'edgeOnly': (7, 'space-navy')},
        # The ochre plate on each shoulder: bolted on, so it shudders on a hit.
        {'id': 'plateL', 'rects': [(8, 10, 14, 18)], 'ramps': ['industrial-ochre', 'space-navy'], 'mirror': 'plateR', 'z': 2},
    ],
    'needle': [
        # The sensor spike in the prow: it telescopes forward to scan.
        {'id': 'spike', 'rects': [(13, 0, 18, 6)], 'z': 1},
        # The fin tip at the head of each nacelle (the recipe's retro brake ports sit here): it opens to brake.
        {'id': 'finL', 'rects': [(0, 14, 5, 18)], 'mirror': 'finR', 'z': 2},
        # The nozzle at the foot of each nacelle: it gimbals a pixel in turns.
        {'id': 'nozL', 'rects': [(0, 41, 5, 44)], 'mirror': 'nozR', 'z': 2},
        # The recipe's `nacelle` part (rect [0,14,5,30]).
        {'id': 'nacL', 'rects': [(0, 19, 5, 44)], 'mirror': 'nacR', 'z': 1},
        # The thin swept pylons: they bend between fuselage and nacelle.
        {'id': 'pylonL', 'rects': [(6, 24, 9, 28), (6, 34, 10, 37)], 'mirror': 'pylonR', 'z': 1},
    ],
    'manta': [
        # The sensor barbels curling off the head: they reach for the rock and work it.
        {'id': 'barbL', 'rects': [(19, 4, 24, 10), (25, 4, 26, 6)], 'mirror': 'barbR', 'z': 1},
        # The twin siphons at the stern: they pulse with each jet.
        {'id': 'sipL', 'rects': [(22, 46, 27, 51)], 'mirror': 'sipR', 'z': 1},
        # The recipe's `tail` part, the whole whip.
        {'id': 'tail', 'rects': [(27, 51, 32, 63)], 'z': -1},
        # The mantle wings (the recipe's `wingtip` part, the whole wing so it can ripple).
        {'id': 'wingL', 'rects': [(0, 11, 21, 45)], 'mirror': 'wingR', 'z': 1},
    ],
    'taproot': [
        # The geode crystals are found by colour (see crystals()); then these.
        {'id': 'prongL', 'rects': [(22, 2, 38, 28)], 'z': 1},
        {'id': 'prongR', 'rects': [(43, 8, 57, 28)], 'z': 1},
        # The iron plate bolted over a wound in the bark.
        {'id': 'plate', 'rects': [(46, 40, 51, 56)], 'z': 2},
        # The cutting laser on its bracket.
        {'id': 'laser', 'rects': [(55, 29, 60, 51), (54, 29, 54, 43), (54, 48, 54, 51)], 'z': 1},
        # The ship's engine bolted into the roots (with the roots growing back over it).
        {'id': 'engine', 'rects': [(34, 70, 47, 79)], 'z': 1},
    ],
}


def load(name):
    with open(os.path.join(ASSETS, name)) as f:
        return json.load(f)


def palette():
    ramps = json.load(open(os.path.join(ROOT, 'art', 'style', 'palette.json')))['ramps']
    tone = {}
    for r, cs in ramps.items():
        for t, c in enumerate(cs):
            tone.setdefault((int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16)), (r, t))
    return ramps, tone


RAMPS, TONE = palette()


def expand(parts, width):
    out = []
    for p in parts:
        out.append(p)
        if p.get('mirror'):
            q = dict(p)
            q['id'] = p['mirror']
            q['mirror'] = None
            q['rects'] = [(width - 1 - r[2], r[1], width - 1 - r[0], r[3]) for r in p['rects']]
            if p.get('edgeOnly'):
                q['edgeOnly'] = (width - 1 - p['edgeOnly'][0], p['edgeOnly'][1])
            out.append(q)
    return out


def crystals(img):
    """Taproot: each violet geode crystal growing out of the bark (left of the trunk) is its own part."""
    px = img.load()
    w, h = img.size
    glow = {'magic-violet', 'magic-prism'}

    def ramp(x, y):
        if not (0 <= x < w and 0 <= y < h) or px[x, y][3] == 0:
            return None
        return TONE.get(px[x, y][:3], ('?', 0))[0]

    seen = {}
    comps = []
    for y in range(30, 63):
        for x in range(0, 35):
            if (x, y) in seen or ramp(x, y) not in glow:
                continue
            k = len(comps)
            stack = [(x, y)]
            seen[(x, y)] = k
            cells = []
            while stack:
                cx, cy = stack.pop()
                cells.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if (nx, ny) not in seen and nx <= 34 and 30 <= ny <= 62 and ramp(nx, ny) in glow:
                        seen[(nx, ny)] = k
                        stack.append((nx, ny))
            comps.append(cells)
    comps = [c for c in comps if len(c) > 12]
    # Each crystal also takes its own outline: navy pixels touching it and touching no bark.
    for k, cells in enumerate(comps):
        own = set(cells)
        for (cx, cy) in list(cells):
            for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1), (cx + 1, cy + 1), (cx - 1, cy - 1), (cx + 1, cy - 1), (cx - 1, cy + 1)):
                if (nx, ny) in own or ramp(nx, ny) != 'space-navy' or nx > 34:
                    continue
                touch = [ramp(a, b) for a, b in ((nx + 1, ny), (nx - 1, ny), (nx, ny + 1), (nx, ny - 1))]
                if all(t in (None, 'space-navy') or t in glow for t in touch):
                    own.add((nx, ny))
        comps[k] = own
    comps.sort(key=lambda c: -len(c))
    names = {}
    big = comps[0]
    rest = sorted(comps[1:3], key=lambda c: min(y for _, y in c))
    names['cryA'] = big
    names['cryC'] = rest[0]
    names['cryB'] = rest[1]
    return names


def cut(short, img, width):
    """Assign every opaque pixel to a part; returns {id: set of (x, y)} with 'core' for the rest, and z orders."""
    px = img.load()
    w, h = img.size
    parts = expand(PARTS[short], width)
    owner = {}
    pre = crystals(img) if short == 'taproot' else {}
    for pid, cells in pre.items():
        for c in cells:
            owner[c] = pid
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0 or (x, y) in owner:
                continue
            ramp = TONE.get(px[x, y][:3], ('?', 0))[0]
            for p in parts:
                if not any(r[0] <= x <= r[2] and r[1] <= y <= r[3] for r in p['rects']):
                    continue
                if p.get('ramps') and ramp not in p['ramps']:
                    continue
                eo = p.get('edgeOnly')
                if eo and x == eo[0] and ramp != eo[1]:
                    continue
                owner[(x, y)] = p['id']
                break
            else:
                owner[(x, y)] = 'core'
    z = {p['id']: p.get('z', 1) for p in parts}
    z.update({k: -1 for k in pre})
    z['core'] = 0
    groups = {}
    for c, pid in owner.items():
        groups.setdefault(pid, set()).add(c)
    order = [p['id'] for p in parts if p['id'] in groups] + sorted(k for k in pre) + ['core']
    return groups, z, order


def layer(img, cells):
    xs = [c[0] for c in cells]
    ys = [c[1] for c in cells]
    x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
    out = Image.new('RGBA', (x1 - x0 + 1, y1 - y0 + 1), (0, 0, 0, 0))
    src = img.load()
    dst = out.load()
    for (x, y) in cells:
        dst[x - x0, y - y0] = src[x, y]
    return out, x0, y0


def scorch(img, meta):
    """Stage-2 damage baked onto the rest frame (scorch marks of stages 1 and 2)."""
    out = img.copy()
    dmg = meta.get('damage')
    if not dmg or not dmg.get('scorch'):
        return None
    px = out.load()
    for part in dmg['scorch'].split(';'):
        x, y, s, c = (int(v) for v in part.split(','))
        if s > 2 or not (0 <= x < out.width and 0 <= y < out.height) or px[x, y][3] == 0:
            continue
        hexc = dmg['colours'][c].lstrip('#')
        px[x, y] = (int(hexc[0:2], 16), int(hexc[2:4], 16), int(hexc[4:6], 16), 255)
    return out


def write_ship(short, rest, dmg, sp_dir):
    groups, z, order = cut(short, rest, rest.width)
    rest.save(os.path.join(sp_dir, f'{short}.png'))
    layers = []
    for pid in order:
        cells = groups[pid]
        im, x0, y0 = layer(rest, cells)
        name = f'{short}-{pid}.png'
        im.save(os.path.join(sp_dir, name))
        entry = {'id': pid, 'x': x0, 'y': y0, 'w': im.width, 'h': im.height, 'z': z[pid], 'src': 'sprites/' + name, 'n': len(cells)}
        if dmg is not None:
            dim, _, _ = layer(dmg, cells)
            if dim.tobytes() != im.tobytes():
                dname = f'{short}-{pid}-dmg.png'
                dim.save(os.path.join(sp_dir, dname))
                entry['dmg'] = 'sprites/' + dname
        layers.append(entry)
    return layers


def snap_to_palette(img):
    pal = [k for k in TONE]

    def near(c):
        # Nearest palette colour (weighted RGB): the Chantry concept used its own wood tones; snap them to the palette.
        def dist(p):
            rm = (c[0] + p[0]) / 2
            return (2 + rm / 256) * (c[0] - p[0]) ** 2 + 4 * (c[1] - p[1]) ** 2 + (2 + (255 - rm) / 256) * (c[2] - p[2]) ** 2
        return min(pal, key=dist)

    px = img.load()
    memo = {}
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a < 128:
                px[x, y] = (0, 0, 0, 0)
                continue
            if (r, g, b) not in memo:
                memo[(r, g, b)] = near((r, g, b))
            px[x, y] = memo[(r, g, b)] + (255,)
    return img


def main():
    if not os.path.exists(os.path.join(ASSETS, 'registry.json')):
        sys.exit('public/assets is missing: run npm run art:compile first')
    reg = load('registry.json')
    atlas = Image.open(os.path.join(ASSETS, 'sprites.png')).convert('RGBA')
    sframes = load('sprites.json')['frames']
    sp_dir = os.path.join(OUT, 'sprites')
    os.makedirs(sp_dir, exist_ok=True)
    for name in os.listdir(sp_dir):
        if name.endswith('.png'):
            os.remove(os.path.join(sp_dir, name))
    data = {}
    for short, sid in SHIPS:
        meta = reg['sprites'][sid]
        f = sframes[sid]['frame']
        rest = atlas.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
        dmg = scorch(rest, meta)
        layers = write_ship(short, rest, dmg, sp_dir)
        eng = meta['engine']
        anim = meta.get('anim') or {}
        data[short] = {
            'id': sid,
            'size': meta['size'],
            'pivot': meta['pivot'],
            'rest': f'sprites/{short}.png',
            'layers': layers,
            'anchors': {a['id']: [a['x'], a['y']] for a in meta['anchors']},
            'engine': {k: eng[k] for k in ('shape', 'colours', 'width', 'length', 'nozzles', 'flicker', 'flickerMs', 'idleGlow') if k in eng},
            'brake': eng.get('brake'),
            'lamp': anim.get('lamp'),
        }

    src = os.path.join(ROOT, 'docs', 'design', 'magitech', 'chantry')
    body = snap_to_palette(Image.open(os.path.join(src, 'taproot-body.png')).convert('RGBA'))
    glow = snap_to_palette(Image.open(os.path.join(src, 'taproot-body-glow.png')).convert('RGBA'))
    layers = write_ship('taproot', body, None, sp_dir)
    glow.crop(glow.getbbox()).save(os.path.join(sp_dir, 'taproot-glow.png'))
    gb = glow.getbbox()
    with open(os.path.join(src, 'chantry.json')) as f:
        tap = next(s for s in json.load(f) if s['id'] == 'taproot')
    roots = next(fx for fx in tap['fx'] if fx['t'] == 'roots')
    flame = next(fx for fx in tap['fx'] if fx['t'] == 'flame')
    data['taproot'] = {'id': 'concept.chantry.taproot', 'size': [tap['W'], tap['H']], 'pivot': [40, 44],
                       'rest': 'sprites/taproot.png', 'layers': layers,
                       'glow': {'src': 'sprites/taproot-glow.png', 'x': gb[0], 'y': gb[1]},
                       'roots': roots['pts'], 'flame': [flame['x'], flame['y']]}

    data['palette'] = RAMPS
    with open(os.path.join(OUT, 'ships-data.js'), 'w') as f:
        f.write('// Generated by extract.py from public/assets (npm run art:compile) and the Chantry concept. Do not edit.\n')
        f.write('window.SHIP_LIFE_DATA = ' + json.dumps(data, separators=(',', ':'), sort_keys=True) + ';\n')
    for short in ('kestrel', 'needle', 'manta', 'taproot'):
        print(short, ', '.join(f"{l['id']}:{l['n']}" for l in data[short]['layers']))
    print('wrote', len(os.listdir(sp_dir)), 'sprites and ships-data.js')


if __name__ == '__main__':
    main()
