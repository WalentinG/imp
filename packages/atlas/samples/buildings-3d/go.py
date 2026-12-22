# Рисунки построек из 3D: pip install bpy pillow numpy; python3 go.py F14 u11 … — тип, проект (1 или 2), уровень. PNG и ширина в мире (.w) — в out/.
# В игре стоят проекты: F1 p1 h1 b1 w1 r2 s1 u1 t2 c1 i1 n2 d1.
import os,sys
import render,fixA,fixB,fixC
from kit import Kit
NEW={}
for m in(fixA,fixB,fixC):NEW.update({k:(v,getattr(m,'MAT',{})) for k,v in m.NEW.items()})
base=dict(render.MATS);os.makedirs('out',exist_ok=True)
for j in sys.argv[1:]:
 t,v,n=j[0],int(j[1]),int(j[2]);pair,extra=NEW[t];render.MATS.clear();render.MATS.update(base);render.MATS.update(extra)
 k=Kit(n*7+v);pair[v-1](k,n);render.shoot(k,os.path.abspath(f'out/{j}.png'),ppu=44)
