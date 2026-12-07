"""Ship Life showcase: copy the real compiled sprites the page needs (read-only use of public/assets).

Run `npm run art:compile` first, then from the repository root:
    python3 -I docs/design/ship-life/extract.py

Writes docs/design/ship-life/sprites/*.png and docs/design/ship-life/ships-data.js. Deterministic and offline.
For each showcased hull: the rest frame, every pose frame the compiler made (thrust, brake, dock, hit, loose, idle),
and a stage-2 damaged look of every frame baked from the registry's scorch map (as the game does in
src/render/ship-fx-layer.ts hullTexture). The Chantry Taproot concept layers are copied from docs/design/magitech/chantry and snapped to the palette.
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'design', 'ship-life')
ASSETS = os.path.join(ROOT, 'public', 'assets')

SHIPS = [
    ('kestrel', 'hull.union.kestrel'),
    ('burro', 'hull.union.burro'),
    ('needle', 'hull.vela.needle'),
    ('tern', 'hull.helix.tern'),
    ('manta', 'hull.pelagi.manta'),
    ('jackal', 'hull.ragline.jackal'),
    ('meridian', 'hull.meridian.meridian-one'),
]
CHANTRY = ['taproot-body.png', 'taproot-body-glow.png', 'taproot-fl.png', 'taproot-lf.png', 'taproot-lf-glow.png']


def load(name):
    with open(os.path.join(ASSETS, name)) as f:
        return json.load(f)


def main():
    if not os.path.exists(os.path.join(ASSETS, 'registry.json')):
        sys.exit('public/assets is missing: run npm run art:compile first')
    reg = load('registry.json')
    atlas = Image.open(os.path.join(ASSETS, 'sprites.png')).convert('RGBA')
    poses = Image.open(os.path.join(ASSETS, 'poses.png')).convert('RGBA')
    sframes = load('sprites.json')['frames']
    pframes = load('poses.json')['frames']
    sp_dir = os.path.join(OUT, 'sprites')
    os.makedirs(sp_dir, exist_ok=True)
    data = {}

    def crop(img, fr):
        f = fr['frame']
        return img.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))

    for short, sid in SHIPS:
        meta = reg['sprites'][sid]
        rest = crop(atlas, sframes[sid])
        rest.save(os.path.join(sp_dir, f'{short}.png'))
        anim = meta.get('anim') or {}
        frames = {'rest': {'src': f'sprites/{short}.png', 'size': meta['size'], 'pivot': meta['pivot']}}
        pose_imgs = {'rest': (rest, meta['pivot'], [])}
        for name, p in (anim.get('poses') or {}).items():
            img = crop(poses, pframes[p['frame']])
            img.save(os.path.join(sp_dir, f'{short}-{name}.png'))
            frames[name] = {'src': f'sprites/{short}-{name}.png', 'size': p['size'], 'pivot': p['pivot'], 'shifts': p.get('shifts', [])}
            pose_imgs[name] = (img, p['pivot'], p.get('shifts', []))
        # Stage-2 damage (scorch of stage 1 and 2) baked onto rest and loose, moved with the pose's parts.
        dmg = meta.get('damage')
        if dmg and dmg.get('scorch'):
            marks = []
            for part in dmg['scorch'].split(';'):
                x, y, s, c = (int(v) for v in part.split(','))
                marks.append((x, y, s, dmg['colours'][c]))
            for name in list(pose_imgs):
                img, piv, shifts = pose_imgs[name]
                out = img.copy()
                px = out.load()
                for bx, by, s, hexc in marks:
                    if s > 2:
                        continue
                    x, y = bx, by
                    if name != 'rest':
                        rx, ry = bx - meta['pivot'][0], by - meta['pivot'][1]
                        dx = dy = 0
                        for sx, sy, sw, sh, ddx, ddy in shifts:
                            if sx <= rx + 0.5 <= sx + sw and sy <= ry + 0.5 <= sy + sh:
                                dx, dy = ddx, ddy
                                break
                        x, y = rx + dx + piv[0], ry + dy + piv[1]
                    if 0 <= x < out.width and 0 <= y < out.height and px[x, y][3] > 0:
                        h = hexc.lstrip('#')
                        px[x, y] = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
                key = 'dmg' if name == 'rest' else 'dmg-' + name
                out.save(os.path.join(sp_dir, f'{short}-{key}.png'))
                frames[key] = {'src': f'sprites/{short}-{key}.png', 'size': [out.width, out.height], 'pivot': piv, 'shifts': shifts}
        eng = meta['engine']
        data[short] = {
            'id': sid,
            'size': meta['size'],
            'pivot': meta['pivot'],
            'frames': frames,
            'anchors': {a['id']: [a['x'], a['y']] for a in meta['anchors']},
            'engine': {k: eng[k] for k in ('shape', 'colours', 'width', 'length', 'nozzles', 'flicker', 'flickerMs')},
            'brake': eng.get('brake'),
            'lamp': anim.get('lamp'),
            'poses': {k: anim.get(k) for k in ('thrust', 'brake', 'dock', 'hit', 'loose', 'idle')},
        }

    src = os.path.join(ROOT, 'docs', 'design', 'magitech', 'chantry')
    ramps = json.load(open(os.path.join(ROOT, 'art', 'style', 'palette.json')))['ramps']
    pal = [(int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16)) for ramp in ramps.values() for c in ramp]

    def near(c):
        # Nearest palette colour (weighted RGB): the Chantry concept used its own wood tones; snap them to the palette.
        def dist(p):
            rm = (c[0] + p[0]) / 2
            return (2 + rm / 256) * (c[0] - p[0]) ** 2 + 4 * (c[1] - p[1]) ** 2 + (2 + (255 - rm) / 256) * (c[2] - p[2]) ** 2
        return min(pal, key=dist)

    for name in CHANTRY:
        img = Image.open(os.path.join(src, name)).convert('RGBA')
        px = img.load()
        memo = {}
        for y in range(img.height):
            for x in range(img.width):
                r, g, b, a = px[x, y]
                if a == 0:
                    px[x, y] = (0, 0, 0, 0)
                    continue
                if (r, g, b) not in memo:
                    memo[(r, g, b)] = near((r, g, b))
                px[x, y] = memo[(r, g, b)] + (255,)
        img.save(os.path.join(sp_dir, name))
    with open(os.path.join(src, 'chantry.json')) as f:
        tap = next(s for s in json.load(f) if s['id'] == 'taproot')
    data['taproot'] = {'id': 'concept.chantry.taproot', 'W': tap['W'], 'H': tap['H'],
                       'layers': [{**l, 'src': 'sprites/' + l['src'], **({'glow': 'sprites/' + l['glow']} if l.get('glow') else {})} for l in tap['layers']],
                       'fx': tap['fx']}

    data['palette'] = ramps
    with open(os.path.join(OUT, 'ships-data.js'), 'w') as f:
        f.write('// Generated by extract.py from public/assets (npm run art:compile) and the Chantry concept. Do not edit.\n')
        f.write('window.SHIP_LIFE_DATA = ' + json.dumps(data, separators=(',', ':'), sort_keys=True) + ';\n')
    print('wrote', len(os.listdir(sp_dir)), 'sprites and ships-data.js')


if __name__ == '__main__':
    main()
