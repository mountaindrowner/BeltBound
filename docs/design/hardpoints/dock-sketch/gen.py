import json, base64, io
from PIL import Image
root = '/home/user/BeltBound'
ev = root + '/docs/testing/evidence/m6-hardpoints-04/review/'
H = {h['id']: h for h in json.load(open(root + '/content/hulls.json'))['hulls']}
S = json.load(open(root + '/public/assets/sprites.json'))['frames']
R = json.load(open(root + '/public/assets/registry.json'))['sprites']
idx = {h['hull']: h for h in json.load(open(ev + 'index.json'))['hulls']}
atlas = Image.open(root + '/public/assets/sprites.png').convert('RGBA')
FEAT = ['hull.union.kestrel', 'hull.vela.needle', 'hull.vela.pipit', 'hull.helix.tern', 'hull.vela.lantern', 'hull.vela.nomad', 'hull.tessel.osprey', 'hull.helix.wasp']
def uri(im):
    b = io.BytesIO(); im.save(b, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
rows = []
for hid, ix in idx.items():
    h = H[hid]; f = S[h['sprite']]['frame']; piv = R[h['sprite']]['pivot']
    hull = atlas.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
    big = Image.open(ev + ix['picture']['after']).convert('RGBA')
    W = big.width // 6; Hh = (big.height - 20 - 16) // 6
    assert W - 32 == f['w'], (hid, W, f['w'])
    bg = big.getpixel((1, 30))
    comp = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
    for cy in range(Hh):
        for cx in range(W):
            p = big.getpixel((cx * 6 + 4, 20 + cy * 6 + 4))
            if p[:3] != bg[:3]: comp.putpixel((cx, cy), p)
    bare = Image.new('RGBA', (W, Hh), (0, 0, 0, 0)); bare.paste(hull, (16, 16))
    box = comp.getbbox(); bb = bare.getbbox()
    box = (min(box[0], bb[0]) - 4, min(box[1], bb[1]) - 4, max(box[2], bb[2]) + 4, max(box[3], bb[3]) + 4)
    box = (max(0, box[0]), max(0, box[1]), min(W, box[2]), min(Hh, box[3]))
    comp = comp.crop(box); bare = bare.crop(box)
    ox, oy = 16 - box[0], 16 - box[1]  # hull sprite origin inside the crop
    axis = (ox + piv[0] + ix['mirrorAxis']) if ix['symmetric'] else None  # pixel-edge x of the mirror line in crop coords
    rows.append({'id': hid, 'name': h['name'], 'feat': FEAT.index(hid) if hid in FEAT else 99, 'w': comp.width, 'h': comp.height,
                 'ox': ox, 'oy': oy, 'axis': axis, 'guns': uri(comp), 'hull': uri(bare)})
rows.sort(key=lambda r: (r['feat'], r['name']))
json.dump(rows, open('data.json', 'w'), separators=(',', ':'))
print(len(rows), sum(len(r['guns']) + len(r['hull']) for r in rows), [(r['name'], r['w'], r['h']) for r in rows[:3]])
Image.open(io.BytesIO(base64.b64decode(rows[0]['guns'].split(',')[1]))).resize((rows[0]['w'] * 8, rows[0]['h'] * 8), Image.NEAREST).save('../dd-kestrel-check.png')
