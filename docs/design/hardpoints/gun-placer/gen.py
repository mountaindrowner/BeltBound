# Data for the Gun Placer page: hull layers (from the dock-sketch data) plus every gun part sprite.
import json, base64, io, sys
from PIL import Image
root = '/home/user/BeltBound'
dd = json.load(open('../dockdraw/data.json'))
H = {h['id']: h for h in json.load(open(root + '/content/hulls.json'))['hulls']}
S = json.load(open(root + '/public/assets/sprites.json'))['frames']
R = json.load(open(root + '/public/assets/registry.json'))['sprites']
atlas = Image.open(root + '/public/assets/sprites.png').convert('RGBA')
def uri(im):
    b = io.BytesIO(); im.save(b, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
for s in dd:
    piv = R[H[s['id']]['sprite']]['pivot']
    s['px'], s['py'] = s['ox'] + piv[0], s['oy'] + piv[1]
GUNS = [('autocannon', 'Autocannon'), ('railgun', 'Railgun'), ('pulse-laser', 'Pulse laser'), ('plasma-lance', 'Plasma lance'),
        ('ion-cannon', 'Ion cannon'), ('missile-pod', 'Missile rack'), ('point-defence', 'Point defence'), ('phase-emitter', 'Phase screen')]
KINDS = [('base.starboard', 'Side base'), ('base.fore', 'Front base'), ('barrel.starboard', 'Barrel, hinge at edge'), ('barrel', 'Barrel, hinge in middle'), ('', 'Turret gun')]
sprites, guns = {}, []
def add(sid):
    f = S[sid]['frame']; r = R[sid]
    im = atlas.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
    sprites[sid] = {'w': f['w'], 'h': f['h'], 'pv': r['pivot'], 'src': uri(im)}
for g, name in GUNS:
    parts = []
    for k, label in KINDS:
        sid = f'kit.module.{g}' + ('.' + k if k else '')
        if sid in R: add(sid); parts.append({'id': sid, 'label': label, 'kind': k or 'turret'})
    guns.append({'id': g, 'name': name, 'parts': parts})
add('kit.mount.turret-ring')
json.dump({'ships': dd, 'guns': guns, 'sprites': sprites, 'ring': 'kit.mount.turret-ring'}, open('data.json', 'w'), separators=(',', ':'))
print(len(dd), len(sprites), [(g['name'], len(g['parts'])) for g in guns])

# Sketch-only square turret plates (owner idea 2026-12-05: square lowest base, round swivel on top). Not game art.
O, F, L, SH, B = (8, 13, 25, 255), (71, 89, 107, 255), (112, 136, 154, 255), (38, 49, 62, 255), (167, 187, 196, 255)
def plate(n):
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    for y in range(n):
        for x in range(n):
            c = O if x in (0, n - 1) or y in (0, n - 1) else (L if x == 1 or y == 1 else (SH if x == n - 2 or y == n - 2 else F))
            im.putpixel((x, y), c)
    for x, y in ((2, 2), (n - 3, 2), (2, n - 3), (n - 3, n - 3)): im.putpixel((x, y), B)
    return im
d = json.load(open('data.json'))
for sid, n, label in (('sketch.plate.square', 11, 'Square plate'), ('sketch.plate.square-l', 13, 'Square plate, large')):
    d['sprites'][sid] = {'w': n, 'h': n, 'pv': [n // 2, n // 2], 'src': uri(plate(n)), 'label': label}
d['plates'] = ['sketch.plate.square-l', 'sketch.plate.square']
json.dump(d, open('data.json', 'w'), separators=(',', ':'))
print('plates added')

# Owner 2026-12-05: "remove the black outline from the guns". Each part also gets an outline-free copy:
# dark outline pixels that touch the outside (transparency or the sprite edge) are cleared.
def strip(im):
    w, h = im.size; px = im.load(); out = im.copy(); o = out.load()
    def dark(p): return p[3] > 0 and max(p[:3]) < 40
    def outside(x, y): return x < 0 or y < 0 or x >= w or y >= h or px[x, y][3] == 0
    for y in range(h):
        for x in range(w):
            if dark(px[x, y]) and any(outside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                o[x, y] = (0, 0, 0, 0)
    return out
d = json.load(open('data.json'))
for sid, s in d['sprites'].items():
    im = Image.open(io.BytesIO(base64.b64decode(s['src'].split(',')[1]))).convert('RGBA')
    s['bare'] = uri(strip(im))
json.dump(d, open('data.json', 'w'), separators=(',', ':'))
print('outline-free copies added')
sheet = Image.new('RGBA', (900, 160), (40, 50, 70, 255)); x = 4
for sid in ['kit.module.autocannon.base.starboard', 'kit.module.autocannon.barrel.starboard', 'kit.module.railgun', 'kit.module.railgun.base.fore', 'kit.mount.turret-ring', 'sketch.plate.square-l']:
    for key in ('src', 'bare'):
        im = Image.open(io.BytesIO(base64.b64decode(d['sprites'][sid][key].split(',')[1]))).convert('RGBA')
        im = im.resize((im.width * 6, im.height * 6), Image.NEAREST); sheet.paste(im, (x, 4), im); x += im.width + 6
    x += 10
sheet.save('../outline-check.png')
