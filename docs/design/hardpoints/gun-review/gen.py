import json, shutil, sys
src = '/home/user/BeltBound/docs/testing/evidence/m6-hardpoints-04/review/'
d = json.load(open(src + 'index.json'))
MAKERS = {'union':'Union Works','vela':'Vela','ragline':'Ragline','helix':'Helix','glubbi':'Glubbi','klykk':'Klykk','pelagi':'Pelagi','meridian':'Meridian','tessel':'Tessel'}
ORDER = list(MAKERS)
out = []
for h in d['hulls']:
    mk = h['hull'].split('.')[1]
    edge, tur = [], 0
    for m in h['mounts']:
        if m['mount'] == 'turret':
            tur += 1; continue
        flags = [f for f in m['flags'] if not f.startswith('moved')]
        edge.append({'id': m['id'], 'side': m['side'], 'feature': m['feature'], 'align': m['alignment'],
                     'partner': m['partner'], 'same': m['pixelIdentical'], 'moved': m['seatShiftPx'],
                     'flags': flags})
    for k in ('before', 'after'):
        shutil.copy(src + h['picture'][k], 'img/' + h['picture'][k])
    out.append({'id': h['hull'], 'name': h['name'], 'maker': MAKERS.get(mk, mk), 'mk': ORDER.index(mk) if mk in ORDER else 99,
                'sym': h['symmetric'], 'turrets': tur, 'edge': edge,
                'compromise': sum(1 for e in edge if any(f.startswith(('compromise', 'no flat')) for f in e['flags'])),
                'before': 'img/' + h['picture']['before'], 'after': 'img/' + h['picture']['after']})
out.sort(key=lambda h: (h['mk'], h['name']))
json.dump(out, open('data.json', 'w'), separators=(',', ':'))
print(len(out), sum(len(h['edge']) for h in out), sum(h['turrets'] for h in out), sum(h['compromise'] for h in out))
