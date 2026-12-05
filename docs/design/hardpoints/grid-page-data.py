import json,base64,io,sys
from PIL import Image
root=sys.argv[1]; out=sys.argv[2]
H=json.load(open(f'{root}/content/hulls.json'))['hulls']
S=json.load(open(f'{root}/public/assets/sprites.json'))['frames']
R=json.load(open(f'{root}/public/assets/registry.json'))['sprites']
A=json.load(open(f'{root}/content/hull-arcs.json'))['hulls']
atlas=Image.open(f'{root}/public/assets/sprites.png').convert('RGBA')
order={'S':0,'M':1,'H':2,'C':3}
rows=[]
for h in H:
  f=S[h['sprite']]['frame']; r=R[h['sprite']]
  img=atlas.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
  b=io.BytesIO(); img.save(b,'PNG')
  arcs=A.get(h['id'],{})
  guns=[{'id':s['id'],'mount':s['mount'],'at':s['at'],'arcs':arcs.get('guns',{}).get(s['id'],{}).get('clear')} for s in h['slots'] if s['type']=='weapon']
  cut=arcs.get('cutter')
  rows.append({'id':h['id'],'name':h['name'],'cls':h.get('class'),'maker':h.get('manufacturer'),'role':h.get('role'),
   'w':f['w'],'h':f['h'],'pivot':r['pivot'],'png':'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode(),
   'guns':guns,'cutter':({'at':cut['at'],'arcs':cut['clear']} if cut else None),
   'slots':{t:sum(1 for s in h['slots'] if s['type']==t) for t in ('mining','weapon','utility','shield','engine')}})
rows.sort(key=lambda x:(order.get(x['cls'],9),x['w']*x['h']))
json.dump(rows,open(out,'w'),separators=(',',':'))
print(len(rows), sum(len(x['png']) for x in rows))
