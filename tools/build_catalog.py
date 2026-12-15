# Каталог графики. Читает опись семейств assets/catalog/families.json и описания нарезок assets/atlases/*-meta.json, затем:
#   1) проверяет, что в каждом семействе столько спрайтов, сколько строк × столбцов, и что нет наборов вне описи;
#   2) пишет assets/catalog/catalog.json (каждый спрайт с понятным именем, строкой и столбцом) и assets/catalog/README.md;
#   3) рисует обзорные листы assets/catalog/sheets/<семейство>.jpg с подписями строк и столбцов;
#   4) пишет таблицу спрайтов для генератора packages/world/src/assets/sprites.ts;
#   5) кладёт картинки страниц в общую папку scenes/assets/ в формате webp (список по страницам в описи нужен, чтобы знать, какие картинки нужны).
# Запуск из корня проекта: python3 tools/build_catalog.py
# Заменить лист: положить новый в assets/source, нарезать тем же скриптом в тот же атлас (команда записана в описи), запустить этот скрипт.
import json, os, glob, shutil, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
OUT='assets/atlases/'; CAT='assets/catalog/'
F=json.load(open(CAT+'families.json',encoding='utf-8'))
metas={}
for p in glob.glob(OUT+'*-meta.json'): metas[os.path.basename(p)]=json.load(open(p,encoding='utf-8'))
# в ранних описаниях набор записан словарём «номер → спрайт»: привести к списку
for m in metas.values():
    for k,v in list(m.items()):
        if isinstance(v,dict) and all(x.isdigit() for x in v): m[k]=[v[str(i)] for i in range(len(v))]
def font(sz):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/System/Library/Fonts/Supplemental/Arial Unicode.ttf','/Library/Fonts/Arial Unicode.ttf','/System/Library/Fonts/Helvetica.ttc'):
        if os.path.exists(p): return ImageFont.truetype(p,sz)
    return ImageFont.load_default()
problems=[]; catalog=[]; covered=set(); atlases={}; table={}
os.makedirs(CAT+'sheets',exist_ok=True)
for fam in F['families']:
    sets=fam.get('sets') or [fam['set']]
    entry={k:fam[k] for k in fam}; entry['sprites']=[]
    if fam['meta']=='*':
        for s in sets:
            covered.add(s)
            if not os.path.exists(OUT+s+'-meta.json'): problems.append(f"{fam['id']}: нет описания нарезки {s}-meta.json")
        catalog.append(entry); continue
    m=metas.get(fam['meta'])
    if m is None: problems.append(f"{fam['id']}: нет файла {fam['meta']}"); catalog.append(entry); continue
    if not os.path.exists(OUT+fam['atlas']): problems.append(f"{fam['id']}: нет атласа {fam['atlas']}")
    for s in sets:
        if s not in m: problems.append(f"{fam['id']}: в {fam['meta']} нет набора {s}"); continue
        covered.add(s); table[s]=m[s]
        for sp in m[s]: atlases[sp[0]]=os.path.splitext(fam['atlas'])[0]
    if 'set' in fam and fam['set'] in m:
        full=m[fam['set']]; first,count=fam.get('range',[0,len(full)]); rows,cols=fam['rows'],fam['cols']
        if count!=len(rows)*len(cols): problems.append(f"{fam['id']}: спрайтов {count}, а в описи {len(rows)}×{len(cols)}")
        for n in range(min(count,len(rows)*len(cols))):
            sp=full[first+n]; r,c=divmod(n,len(cols))
            entry['sprites'].append({'id':f"{fam['id']}.{r}.{c}",'name':(rows[r]+', '+cols[c]) if len(rows)>1 else cols[c],'set':fam['set'],'index':first+n,'row':r,'col':c,'atlasId':sp[0],'rect':sp[1:5],'anchor':sp[5:7]})
        # обзорный лист: строки и столбцы с подписями
        im=cv2.imread(OUT+fam['atlas'],cv2.IMREAD_UNCHANGED)
        if im is not None and im.shape[2]==4 and entry['sprites']:
            cw=max(s['rect'][2] for s in entry['sprites'])+16; ch=max(s['rect'][3] for s in entry['sprites'])+16; k=min(1,220/max(cw,ch)); cw=int(cw*k)+8; ch=int(ch*k)+8
            LW,TH=230,64; sheet=Image.new('RGB',(LW+cw*len(cols),TH+ch*len(rows)),(34,44,30)); d=ImageDraw.Draw(sheet); f=font(15); fb=font(20)
            d.text((8,8),fam['title'],font=fb,fill=(236,228,208))
            for c,name in enumerate(cols): d.multiline_text((LW+c*cw+4,34),name.replace(' ','\n',1) if len(name)>cw/9 else name,font=font(13),fill=(210,166,74),spacing=0)
            for r,name in enumerate(rows): d.multiline_text((8,TH+r*ch+ch//2-16),'\n'.join([name[i:i+24] for i in range(0,len(name),24)]),font=f,fill=(210,166,74))
            for s in entry['sprites']:
                x,y,w,h=s['rect']; t=im[y:y+h,x:x+w]; t=cv2.resize(t,(max(1,int(w*k)),max(1,int(h*k))),interpolation=cv2.INTER_AREA)
                pi=Image.fromarray(cv2.cvtColor(t,cv2.COLOR_BGRA2RGBA)); sheet.paste(pi,(LW+s['col']*cw+(cw-pi.width)//2,TH+s['row']*ch+ch-pi.height-4),pi)
            sheet.save(CAT+'sheets/'+fam['id']+'.jpg',quality=86)
    catalog.append(entry)
for name,m in metas.items():
    for s,v in m.items():
        if isinstance(v,list) and v and isinstance(v[0],list) and s not in covered and s not in ('pat','old','roadtex'): problems.append(f"набор {s} из {name} не входит ни в одно семейство")
json.dump({'families':catalog,'atlases':atlases},open(CAT+'catalog.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
# таблица спрайтов для генератора
order=sorted(table,key=lambda s:(table[s][0][0],list(table).index(s)))
ts="// Таблица спрайтов: набор → [[атлас, x, y, ширина, высота, опораX, опораY], …].\n// Файл создаёт tools/build_catalog.py из assets/atlases/*-meta.json и описи assets/catalog/families.json. Руками не править.\nexport type Sprite = readonly [atlas: number, x: number, y: number, w: number, h: number, ax: number, ay: number];\n/** Точек спрайта на одну клетку карты. */\nexport const PX_PER_CELL = 156;\n/** Номер атласа → имя картинки без расширения. */\nexport const ATLASES: Record<number, string> = "+json.dumps({int(k):v for k,v in sorted(atlases.items())})+";\nexport const SPRITES = {\n"
for s in order: ts+=f"  {s}: {json.dumps(table[s])},\n"
ts+="} as const satisfies Record<string, readonly Sprite[]>;\nexport type SpriteSet = keyof typeof SPRITES;\n"
open('packages/world/src/assets/sprites.ts','w',encoding='utf-8').write(ts)
# картинки по страницам
copied=[]
for scene,names in F['scenes'].items():
    for n in names:
        dst=f'scenes/assets/{n}.webp'; src=next((p for p in (OUT+n+'.webp',OUT+n+'.png',OUT+'sea_land.webp' if n=='ground' else '') if p and os.path.exists(p)),None)
        if n=='ground' and os.path.exists(dst): continue  # ground.webp собран из двух атласов земли отдельным скриптом
        if not src: problems.append(f"страница {scene}: нет картинки {n}"); continue
        if os.path.exists(dst) and os.path.getmtime(dst)>=os.path.getmtime(src): continue
        os.makedirs(os.path.dirname(dst),exist_ok=True)
        if src.endswith('.webp'): shutil.copy(src,dst)
        else: cv2.imwrite(dst,cv2.imread(src,cv2.IMREAD_UNCHANGED),[cv2.IMWRITE_WEBP_QUALITY,92])
        copied.append(dst)
# README
md="# Каталог графики\n\nСоздан `tools/build_catalog.py`. Править нужно опись `families.json`, а не этот файл.\n\n"
md+="Семейство это один лист с понятным устройством: **эволюция** (один объект по возрастам или уровням), **виды** (разные объекты одного рода), **сетка** (два признака), **старое** (ранние листы).\n\n"
md+="## Как заменить лист\n\n1. Новый лист положить в `assets/source/…` под следующим номером.\n2. Нарезать в тот же атлас той же командой (она записана в описи, поле `cut`).\n3. `python3 tools/build_catalog.py`: проверит число спрайтов, обновит таблицу генератора, обзорные листы и картинки страниц.\n4. `npm run scene` в `packages/world`, чтобы страницы увидели новую таблицу.\n\nПорядок спрайтов в листе менять нельзя: номер это строка × число столбцов + столбец.\n\n"
md+="## Семейства\n\n| Семейство | Группа | Устройство | Спрайтов | Где используется | Состояние | Исходник |\n| --- | --- | --- | --- | --- | --- | --- |\n"
for e in catalog:
    n=len(e['sprites']) or sum(len(table.get(s,[])) for s in (e.get('sets') or []))
    lay=e['kind']+(f": {len(e['rows'])}×{len(e['cols'])}, растёт по "+('строкам' if e.get('evolves')=='rows' else 'столбцам') if e['kind']=='эволюция' else (f": {len(e['rows'])}×{len(e['cols'])}" if 'rows' in e else ''))
    md+=f"| **{e['title']}** (`{e['id']}`) | {e['group']} | {lay} | {n or '—'} | {', '.join(e['usedBy']) or 'нигде'} | {e['status']} | {', '.join('`'+s+'`' for s in e['source'])} |\n"
md+="\n## Что не так\n\n"+('\n'.join('- '+p for p in problems) if problems else 'Замечаний нет.')+"\n"
open(CAT+'README.md','w',encoding='utf-8').write(md)
print('семейств',len(catalog),'| наборов в таблице',len(table),'| атласов',len(atlases),'| картинок обновлено',len(copied)); print('\n'.join(problems) or 'замечаний нет')
