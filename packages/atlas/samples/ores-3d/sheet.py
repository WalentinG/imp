# Одна картинка на товар везде: python3 sheet.py <папка от ores.py>. Кладёт руду на лист app/icons.webp и в assets/sprites/find-<имя>.webp.
# Алмаз идёт обратно: с листа иконок на карту.
import sys,os
from PIL import Image,ImageFilter
here=os.path.dirname(os.path.abspath(__file__)); atlas=here+'/../..'; SHEET=atlas+'/../app/icons.webp'
AT=dict(iron=(5,0),coal=(6,0),copper=(0,1),tin=(1,1),silver=(3,3),gold=(4,3),gems=(5,3),diamonds=(6,3)) # как в app/src/icons.ts
def fit(im,w,h,edge): # по размеру и с тонким тёмным краем, как у прочих иконок
    im=im.crop(im.getchannel('A').point(lambda a:255 if a>12 else 0).getbbox()); k=min((w-2*edge)/im.width,(h-2*edge)/im.height)
    im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS); out=Image.new('RGBA',(w,h)); at=((w-im.width)//2,(h-im.height)//2); out.paste(im,at)
    if not edge: return out
    a=out.getchannel('A').filter(ImageFilter.GaussianBlur(edge*.6)).point(lambda v:min(255,int(v*2.2))); rim=Image.new('RGBA',(w,h),(44,28,18,0)); rim.putalpha(a.point(lambda v:int(v*.75))); rim.alpha_composite(out); return rim
sheet=Image.open(SHEET).convert('RGBA'); cell=lambda n:(AT[n][0]*128,AT[n][1]*128)
save=lambda im,n:im.crop(im.getbbox()).save(f'{atlas}/assets/sprites/find-{n}.webp',quality=90,method=6)
for n in AT:
    x,y=cell(n)
    if n=='diamonds': save(fit(sheet.crop((x,y,x+128,y+128)),252,240,0),n); continue
    src=Image.open(f'{sys.argv[1]}/{n}.png').convert('RGBA'); sheet.paste(fit(src,122,122,2).crop((-3,-3,125,125)),(x,y)); save(fit(src,252,240,3),n)
sheet.save(SHEET,quality=92,method=6)
