# Лист построек от Астры → assets/sprites/house-*.webp: python3 cut.py 1 (нужны pillow numpy scipy). Новый лист: sheet-N.webp рядом и имена по местам в SHEETS.
import sys,os
import numpy as np
from PIL import Image,ImageChops,ImageDraw,ImageFilter
from scipy import ndimage
here=os.path.dirname(os.path.abspath(__file__)); n=int(sys.argv[1])
SHEETS={1:[['mine-gold','mine-silver'],['mine-gems','diamonds']],
 2:[['mine-copper','mine-iron'],['mine-coal','tin']],
 3:[['grain','meat','wool'],['horses','timber','scrub']],
 4:[['sugar','tobacco','cotton'],['spices','furs','']]}
def lighten(a): # серебро на карте тускнело: холодный металл и камни светлее, дерево прежнее
    c=a[...,:3]/255; k=np.clip(1-(c.max(2)-c.min(2))*2.2,0,1)[...,None]; a[...,:3]=(c*(1-k)+np.clip(c**.8*1.06,0,1)*k)*255
# Завод у четырёх руд один и тот же, на карте его узнают по крыше и куче руды: камень и трубы светлее и спокойнее, крыша и куча — сочнее.
ROOF=[(97,152),(185,93),(196,113),(227,103),(247,134),(158,167),(147,146),(114,159)]; PILE=[(0,254),(0,222),(38,180),(68,186),(88,225),(102,254)]
TINT={'mine-copper':((1.3,.98,.72),.72),'mine-iron':((.95,1.02,1.12),.62),'mine-coal':((.8,.82,.9),1.25),'tin':((.9,1.04,1),.8)} # краска крыши и её светлота: меньше — светлее
def factory(a,name):
    m=Image.new('L',(a.shape[1],a.shape[0])); d=ImageDraw.Draw(m); d.polygon(ROOF,fill=255); d.polygon(PILE,fill=150 if name!='tin' else 0); m=np.array(m.filter(ImageFilter.GaussianBlur(1.5)))[...,None]/255
    c=a[...,:3]/255; g=c.mean(2,keepdims=True); tint,k=TINT[name]
    a[...,:3]=255*np.clip(np.maximum(0,g+(c-g)*.95)**.72*(1-m)+np.maximum(0,g+(c-g)*1.15)**k*tint*m,0,1)
HALO={2:195,4:195} # свечение вокруг рисунка: всё прозрачнее этого — фон
rows=SHEETS[n]; low=HALO.get(n,12); A=np.array(Image.open(f'{here}/sheet-{n}.webp').convert('RGBA')); alpha=A[...,3].astype(float); H,W=alpha.shape
parts,count=ndimage.label(alpha>max(40,low))
for i in range(1,count+1):
    mine=parts==i
    if mine.sum()<5000: continue # крошки фона
    ys,xs=np.where(mine); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; r=rows[int((y0+y1)/2*len(rows)/H)]; name=r[int((x0+x1)/2*len(r)/W)]
    B=A.copy(); B[...,3]=np.where(ndimage.binary_dilation(mine,iterations=2),np.clip((alpha-low)/(238-low),0,1)*255,0)
    im=Image.fromarray(B).crop((x0-2,y0-2,x1+2,y1+2)); im=im.resize((248,round(im.height*248/im.width)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1,60,2))
    out=Image.new('RGBA',(256,im.height+2)); out.alpha_composite(im,(1,1))
    # тёплая кайма справа отделяет от соседа в ряду
    a=ImageChops.offset(out.getchannel('A'),5,0).filter(ImageFilter.GaussianBlur(1.2)); rim=Image.new('RGBA',out.size,(58,36,20,0)); rim.putalpha(a.point(lambda v:int(v*.62))); rim.alpha_composite(out)
    a=np.array(rim.crop(rim.getbbox())).astype(float)
    if name in TINT: factory(a,name)
    if name=='mine-silver': lighten(a)
    if name=='timber': c=(a[...,:3]/255)**.88; g=c.mean(2,keepdims=True); a[...,:3]=255*np.clip((g+(c-g)*1.3)*[1.08,1.02,.9],0,1) # тёмное дерево терялось у леса: медовее
    Image.fromarray(a.round().astype('uint8')).save(f'{here}/../../assets/sprites/house-{name}.webp',quality=92,method=6); print(name,a.shape[1],a.shape[0])
