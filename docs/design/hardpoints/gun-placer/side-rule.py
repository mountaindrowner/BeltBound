# Draws the owner's side-mount rule on the Kestrel. Run from a folder that holds gunplace/data.json (made by gen.py): python3 -I side-rule.py out.png zoom.png
import json,base64,io,sys
from PIL import Image, ImageDraw
d=json.load(open('gunplace/data.json'));sp=d['sprites']
def img(u): return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA')
def core(sid): i=img(sp[sid]['bare']); return i.crop(i.getbbox())
ship=next(s for s in d['ships'] if s['id']=='hull.union.kestrel')
hull=img(ship['hull']); PX,PY=ship['px'],ship['py']; AX=ship['axis']
mount=core('kit.module.autocannon.base.fore').transpose(Image.Transpose.ROTATE_270)  # top (barrel pixel) now faces right
barrel=core('kit.module.autocannon.barrel').transpose(Image.Transpose.ROTATE_270)    # muzzle now points right
print('mount',mount.size,'barrel',barrel.size)
def outer_edge(rows, xmin, xmax):
    a=hull.load(); e=-1
    for y in rows:
        for x in range(xmax, xmin-1, -1):
            if a[x,y][3]>0: e=max(e,x); break
    return e
def place(im, cy, xlo, xhi, mode):
    """right side: mount flush against the outer wall found between columns xlo..xhi (absolute), centred on row cy"""
    m=mount; rows=range(cy-m.height//2, cy-m.height//2+m.height)
    e=outer_edge(rows, xlo, xhi); mx=e; my=rows[0]  # cover the hull outline pixel so metal meets metal
    # orange (barrel-join) pixel row inside the mount
    ma=m.load(); jy=next(y for y in range(m.height) for x in range(m.width) if ma[x,y][3] and ma[x,y][0]>200 and ma[x,y][2]<120)
    bx=mx+m.width; by=my+jy-barrel.height//2
    for (I,x,y) in ((m,mx,my),(barrel,bx,by)):
        im.alpha_composite(I,(x,y))
        mi=I.transpose(Image.Transpose.FLIP_LEFT_RIGHT); im.alpha_composite(mi,(2*AX-x-I.width,y))
    return (mx,my)
PAD=12
def canvas(): c=Image.new('RGBA',(hull.width+2*PAD,hull.height+2*PAD),(0,0,0,0)); c.alpha_composite(hull,(PAD,PAD)); return c
base=hull; hull=Image.new('RGBA',(base.width+2*PAD,base.height+2*PAD),(0,0,0,0)); hull.alpha_composite(base,(PAD,PAD)); PX+=PAD;PY+=PAD;AX+=PAD
A=hull.copy(); place(A, PY-18, PX+1, PX+8, 'prong')
B=hull.copy(); r=place(B, PY+2, PX+10, PX+23, 'pod')
today=Image.new('RGBA',hull.size,(0,0,0,0)); today.alpha_composite(img(ship['guns']),(PAD,PAD))
k=10;gap=20;W=hull.width*k;H=hull.height*k
out=Image.new('RGBA',(3*W+2*gap,H+30),(11,15,28,255));dr=ImageDraw.Draw(out)
for n,(im,l) in enumerate([(today,'TODAY'),(A,'YOUR RULE: NOSE PRONGS'),(B,'YOUR RULE: SIDE PODS')]):
    rr=im.resize((W,H),Image.NEAREST);out.paste(rr,(n*(W+gap),30),rr);dr.text((n*(W+gap)+6,8),l,fill='white')
out.save(sys.argv[1])
z=B.crop((r[0]-6,r[1]-6,r[0]+16,r[1]+12)); z=z.resize((z.width*24,z.height*24),Image.NEAREST)
bg=Image.new('RGBA',z.size,(11,15,28,255)); bg.alpha_composite(z); bg.save(sys.argv[2])
