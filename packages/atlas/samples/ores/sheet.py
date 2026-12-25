# Одна картинка на товар везде: python3 sheet.py. Режет ores.webp (лист автора 3 × 3, 26.12.2026) на лист app/icons.webp и в assets/sprites/find-<имя>.webp.
import os
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__)); atlas=here+'/../..'; SHEET=atlas+'/../app/icons.webp'
NAMES=('iron','coal','copper','tin','silver','gold','gems','diamonds') # по рядам листа
AT=dict(iron=(5,0),coal=(6,0),copper=(0,1),tin=(1,1),silver=(3,3),gold=(4,3),gems=(5,3),diamonds=(6,3)) # как в app/src/icons.ts
def fit(im,side): # по размеру картинки, серединой
    im=im.crop(im.getchannel('A').point(lambda a:255 if a>12 else 0).getbbox()); k=side/max(im.size)
    return im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
src=Image.open(here+'/ores.webp').convert('RGBA'); sheet=Image.open(SHEET).convert('RGBA')
for i,n in enumerate(NAMES):
    x,y=i%3*418,i//3*418; one=src.crop((x,y,x+418,y+418)); one=one.crop(one.getbbox())
    cell=Image.new('RGBA',(128,128)); s=fit(one,122); cell.paste(s,((128-s.width)//2,(128-s.height)//2)); sheet.paste(cell,(AT[n][0]*128,AT[n][1]*128))
    fit(one,252).save(f'{atlas}/assets/sprites/find-{n}.webp',quality=90,method=6)
sheet.save(SHEET,quality=92,method=6)
