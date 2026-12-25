# Карта похода для окна «Угроза» (threatView.ts): пергамент и рисунки мира, переведённые в тушь. Запуск из packages: python3 app/scripts/threat-map.py
# Заодно кладёт рядом города и стены из atlas/assets/cities. Нужен Pillow.
import math, random
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

OUT = 'app/art/threat/'
INK = (62, 38, 14)

def ink(name, w, flip=False):
    im = Image.open(f'atlas/assets/sprites/{name}.webp').convert('RGBA')
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    if flip: im = ImageOps.mirror(im)
    g = ImageOps.autocontrast(im.convert('L'), cutoff=2).point(lambda v: min(255, int(30 + v * 1.25)))
    out = ImageOps.colorize(g, '#2c1908', '#f7ebc9').convert('RGBA')
    out.putalpha(im.getchannel('A').point(lambda v: int(v * .72)))
    return out

def paper(W, H, rose):
    p = Image.open('app/art/shell/parch.webp').convert('RGB').resize((W, H), Image.LANCZOS)
    p = Image.blend(p, ImageChops.multiply(p, Image.new('RGB', (W, H), '#fbeecb')), .8)
    p = Image.blend(p, Image.new('RGB', (W, H), '#f7e8c2'), .35)
    spots = Image.new('L', (W // 4, H // 4), 0); d = ImageDraw.Draw(spots)
    for _ in range(50):
        x, y, r = random.randrange(W // 4), random.randrange(H // 4), random.randrange(6, 40)
        d.ellipse((x - r, y - r, x + r, y + r), fill=random.randrange(6, 20))
    p.paste(Image.new('RGB', (W, H), '#c79c58'), (0, 0), spots.filter(ImageFilter.GaussianBlur(9)).resize((W, H)))
    edge = Image.new('L', (W // 4, H // 4), 150); ImageDraw.Draw(edge).rounded_rectangle((8, 8, W // 4 - 8, H // 4 - 8), 24, fill=0)
    p.paste(Image.new('RGB', (W, H), '#9a6a2c'), (0, 0), edge.filter(ImageFilter.GaussianBlur(9)).resize((W, H)))
    p = p.convert('RGBA'); o = Image.new('RGBA', (W, H), 0); d = ImageDraw.Draw(o); x, y = rose
    for k in range(16): d.line((x, y, x + 2200 * math.cos(k * math.pi / 8), y + 2200 * math.sin(k * math.pi / 8)), fill=(90, 58, 22, 40), width=2)
    p.alpha_composite(o)
    return p

def put(p, things):
    for name, w, cx, by, flip in things:
        im = ink(name, w, flip); x, y = int(cx - im.width / 2), int(by - im.height)
        p.alpha_composite(im.crop((max(0, -x), max(0, -y), im.width, im.height)), (max(0, x), max(0, y)))

def sea(p, coast, waves):
    """Берег — ломаная точками; море — по ту сторону, которую замыкают `waves['corners']`."""
    W, H = p.size; pts = []
    for a, b in zip(coast, coast[1:]):
        for t in range(12):
            u = t / 12; s = u * u * (3 - 2 * u); j = random.randint(-4, 4)
            pts.append((a[0] + (b[0] - a[0]) * s + j, a[1] + (b[1] - a[1]) * u) if waves['side'] == 'right' else (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * s + j))
    pts.append(coast[-1])
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(pts + waves['corners'], fill=255)
    wash = Image.new('RGBA', (W, H), (92, 142, 150, 0)); wash.putalpha(m.filter(ImageFilter.GaussianBlur(2)).point(lambda v: v * 120 // 255)); p.alpha_composite(wash)
    o = Image.new('RGBA', (W, H), 0); d = ImageDraw.Draw(o); dx, dy = waves['step']
    for k, (off, al) in enumerate([(0, 235), (12, 120), (24, 80), (38, 50), (54, 30)]): d.line([(x + off * dx, y + off * dy) for x, y in pts], fill=(*INK, al), width=5 if k == 0 else 2, joint='curve')
    x0, y0, x1, y1 = waves['box']
    for _ in range(waves['n']):
        x, y = random.randrange(x0, x1), random.randrange(y0, y1)
        for j in range(3): d.arc((x + j * 18, y, x + 18 + j * 18, y + 12), 190, 350, fill=(34, 62, 70, 110), width=2)
    p.alpha_composite(o)

def save(p, name): p.convert('RGB').save(f'{OUT}{name}.webp', quality=80, method=6)

for name in ['capital-england', 'capital-france', 'capital-spain', 'capital-holland', 'capital-portugal', 'capital-sweden', 'town', 'town-up', *(f'{k}-f{i}' for k in ('back', 'front', 'guns') for i in (1, 2, 3))]:
    Image.open(f'atlas/assets/cities/{name}.png').convert('RGBA').resize((420, 420), Image.LANCZOS).save(f'{OUT}{name}.webp', quality=84, method=6)

random.seed(7)
west = [('massif-a', 330, 180, 190, 0), ('massif-b', 280, 430, 170, 0), ('firs-row', 200, 110, 320, 0), ('hillock', 200, 100, 770, 0), ('windmill', 84, 640, 770, 0)]
p = paper(1400, 800, (250, 660)); put(p, west + [('peak-old-a', 170, 660, 160, 0), ('massif-a', 360, 900, 170, 1), ('peak-old-a', 190, 1120, 170, 1), ('massif-b', 300, 1290, 190, 1), ('firs-row', 220, 1300, 290, 0), ('oaks-a', 110, 640, 280, 0), ('firs-row', 200, 830, 780, 0), ('oaks-a', 120, 1040, 780, 0), ('firs-row', 210, 1300, 780, 1)]); save(p, 'land')
p = paper(1400, 800, (1180, 640)); sea(p, [(860, -4), (800, 90), (850, 190), (780, 300), (830, 400), (770, 510), (840, 610), (800, 700), (850, 804)], dict(side='right', corners=[(1400, 800), (1400, 0)], step=(1, 0), box=(910, 30, 1310, 760), n=80))
put(p, west + [('peak-old-a', 150, 650, 160, 0), ('oaks-a', 110, 620, 280, 0)]); save(p, 'shore')
south = [('hillock', 190, 90, 1290, 0), ('windmill', 80, 700, 1000, 0), ('firs-row', 190, 700, 1290, 1), ('oaks-a', 100, 80, 960, 0)]
p = paper(800, 1300, (400, 1010)); put(p, south + [('massif-a', 300, 130, 180, 0), ('peak-old-a', 160, 340, 160, 0), ('massif-b', 270, 540, 170, 1), ('massif-a', 280, 730, 190, 1), ('firs-row', 180, 80, 760, 0), ('oaks-a', 100, 730, 740, 0)]); save(p, 'land-tall')
p = paper(800, 1300, (400, 340)); sea(p, [(-4, 690), (100, 740), (210, 690), (330, 750), (450, 700), (570, 755), (690, 700), (804, 740)], dict(side='top', corners=[(800, 0), (0, 0)], step=(0, -1), box=(20, 30, 730, 640), n=80)); put(p, south); save(p, 'shore-tall')
