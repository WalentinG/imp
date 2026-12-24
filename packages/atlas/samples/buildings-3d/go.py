# Рисунки домиков из 3D: pip install bpy pillow numpy; python3 go.py [grain timber …] — без имён все.
# Пишет assets/sprites/house-<имя>.webp и печатает anchor для строки в assets/sprites.json.
import os,sys
import render,houses
from kit import Kit
for n in sys.argv[1:] or houses.ALL:
 k=Kit(); houses.ALL[n](k); print(n,render.shoot(k,houses.MATS,os.path.abspath(f'../../assets/sprites/{n if n.startswith("find-") else "house-"+n}.webp')),flush=True)
