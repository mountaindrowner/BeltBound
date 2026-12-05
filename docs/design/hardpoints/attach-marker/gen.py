# Data for the Attachment Marker page: every non-turret gun part, deduplicated by art, with and without outline.
# Usage: python3 -I gen.py <repo root> <template> <out html>
import json, base64, io, sys
from PIL import Image
root, tpl, out = sys.argv[1:4]
S = json.load(open(root + '/public/assets/sprites.json'))['frames']
R = json.load(open(root + '/public/assets/registry.json'))['sprites']
atlas = Image.open(root + '/public/assets/sprites.png').convert('RGBA')
def uri(im):
    b = io.BytesIO(); im.save(b, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
def strip(im):  # same outline strip as the Gun Placer
    w, h = im.size; px = im.load(); o2 = im.copy(); o = o2.load()
    dark = lambda p: p[3] > 0 and max(p[:3]) < 40
    outside = lambda x, y: x < 0 or y < 0 or x >= w or y >= h or px[x, y][3] == 0
    for y in range(h):
        for x in range(w):
            if dark(px[x, y]) and any(outside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): o[x, y] = (0, 0, 0, 0)
    return o2
GUNS = [('autocannon', 'Autocannon'), ('railgun', 'Railgun'), ('pulse-laser', 'Pulse laser'), ('plasma-lance', 'Plasma lance'),
        ('ion-cannon', 'Ion cannon'), ('missile-pod', 'Missile rack'), ('point-defence', 'Point defence'), ('phase-emitter', 'Phase screen')]
KINDS = [('base.starboard', 'Side base, right', 'base.port'), ('base.port', 'Side base, left', 'base.starboard'),
         ('base.fore', 'Front base', None), ('base.fore.wide', 'Front base, wide', None),
         ('barrel', 'Barrel', None), ('barrel.wide', 'Barrel, wide', None)]
guns = []
for g, name in GUNS:
    parts = []
    for k, label, twin in KINDS:
        sid = f'kit.module.{g}.{k}'
        if sid not in R: continue
        f = S[sid]['frame']; im = atlas.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
        uses = [s for s in R if s.startswith(f'kit.module.{g}.') and R[s]['hash'] == R[sid]['hash']]
        parts.append({'id': sid, 'kind': k, 'label': label, 'w': f['w'], 'h': f['h'], 'pv': R[sid]['pivot'],
                      'twin': f'kit.module.{g}.{twin}' if twin else None, 'uses': sorted(uses), 'src': uri(im), 'bare': uri(strip(im))})
    guns.append({'id': g, 'name': name, 'parts': parts})
data = json.dumps({'guns': guns}, separators=(',', ':')).replace('<', '\\u003c')
html = open(tpl).read().replace('/*DATA*/null', data)
open(out, 'w').write(html)
print(sum(len(g['parts']) for g in guns), 'parts;', len(html) // 1024, 'KB')
