# Рисунки донесений об угрозе (threatLetter.ts) и листа «Перед концом хода» (turnSheet.ts): полки, корабли, города и холмы игры, переведённые в перо и лёгкую акварель.
# Новый полк или корабль — запустить снова. Из packages: python3 app/scripts/pen-art.py. Нужны Pillow, numpy, opencv.
import glob, os, random
import cv2, numpy as np
from PIL import Image

OUT = 'app/art/letter/'
INK, PAPER = np.array([52, 32, 16], float), np.array([244, 232, 203], float)

def fit(im, h=None, w=None):
    k = h / im.height if h else w / im.width
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)

def pen(im, tint=.42, wash=.5, line=1.0, solid=.55):
    """Контур и штрих — разность размытий (XDoG); тон — бледная акварель; под рисунком — бумага, чтобы задний план не просвечивал."""
    a = np.asarray(im.convert('RGBA')).astype(np.float32); rgb, al = a[..., :3], a[..., 3] / 255
    al = cv2.GaussianBlur((al > solid).astype(np.float32), (0, 0), .7)  # мягкие тени и дымка вокруг картинки перу не нужны
    flat = rgb * al[..., None] + 235 * (1 - al[..., None])
    g = cv2.cvtColor(flat.astype(np.uint8), cv2.COLOR_RGB2GRAY)
    g = cv2.createCLAHE(2.0, (4, 4)).apply(g).astype(np.float32) / 255
    d = cv2.GaussianBlur(g, (0, 0), .75 * line) * 18 - cv2.GaussianBlur(g, (0, 0), 1.5 * line) * 17
    ink = 1 - np.where(d > .52, 1, 1 + np.tanh(7 * (d - .52))).clip(0, 1)
    ink = np.maximum(ink, ((al > .1) & (al < .75)) * .7)
    ink = cv2.GaussianBlur(ink.astype(np.float32), (0, 0), .45)
    soft = cv2.GaussianBlur(flat, (0, 0), 2.2); tone = soft.mean(2, keepdims=True)
    color = PAPER * (1 - wash) + PAPER * (.62 + .38 * (soft * tint + tone * (1 - tint)) / 200).clip(0, 1.05) * wash
    color = color * (1 - tint * .55) + (soft * .62 + 95) * tint * .55
    out = color * (1 - ink[..., None] * .9) + INK * ink[..., None] * .9
    return Image.fromarray(np.dstack([out.clip(0, 255), al * 255]).astype(np.uint8), 'RGBA')

def save(im, name): im.save(f'{OUT}{name}.webp', quality=78, method=6)

for path in sorted(glob.glob('app/art/economy/regiments/*.webp')): save(pen(fit(Image.open(path), h=230)), os.path.basename(path)[:-5])
for path in sorted(glob.glob('app/art/economy/ships/*.webp')): save(pen(fit(Image.open(path), h=250)), os.path.basename(path)[:-5])

# Дела листа «Перед концом хода» (turnSheet.ts): отряды, крестьянин, груз на волнах и три значка с листа иконок.
for path in sorted(glob.glob('app/art/economy/units/*.webp')) + ['app/art/economy/workers/peasant.webp']: save(pen(fit(Image.open(path), h=230)), os.path.basename(path)[:-5])
save(pen(fit(Image.open('app/art/map/thing-cargo.webp').convert('RGBA'), w=300)), 'cargo')
icons = Image.open('app/icons.webp').convert('RGBA')
for name, at in [('grain', 0), ('money', 28), ('book', 40)]:
    cell = icons.crop((at % 7 * 128, at // 7 * 128, at % 7 * 128 + 128, at // 7 * 128 + 128)); save(pen(fit(cell.crop(cell.getbbox()), h=210), line=1.3), name)

C = 'atlas/assets/cities/'
for kind in ['capital-england', 'capital-france', 'capital-spain', 'capital-holland', 'capital-portugal', 'capital-sweden', 'town', 'town-up']:
    for f in range(4):
        base = Image.new('RGBA', (512, 512), 0); k = {'town': .8, 'town-up': .92}.get(kind, 1)
        for name in ([f'back-f{f}', kind, f'front-f{f}', f'guns-f{f}'] if f else [kind]):
            im = Image.open(f'{C}{name}.png').convert('RGBA')
            if name == kind: base.alpha_composite(im); continue
            # Как на карте (towns.js): стены нарисованы под столицу, у города ужимаются к воротам.
            layer = Image.new('RGBA', (512, 512), 0); layer.paste(im.resize((round(512 * k),) * 2, Image.LANCZOS), (round(256 * (1 - k)), round(406 * (1 - k)))); base.alpha_composite(layer)
        save(pen(fit(base.crop(base.getbbox()), w=380), line=.9), f'{kind}-{f}')

S = 'atlas/assets/sprites/'
def hill(name, w, flip=False):
    im = fit(Image.open(f'{S}{name}.webp').convert('RGBA'), w=w)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    p = np.asarray(pen(im, tint=.12, wash=.2, solid=.85)).copy(); p[..., 3] = (p[..., 3] * .62).astype(np.uint8)
    return Image.fromarray(p, 'RGBA')

def ground(W, H, things, name, coast=None):
    p = Image.new('RGBA', (W, H), 0)
    if coast:
        a = np.zeros((H, W, 4), np.uint8); a[..., :3] = (120, 156, 158); pts = np.array(coast, np.int32); fill = np.zeros((H, W), np.uint8)
        cv2.fillPoly(fill, [np.vstack([pts, [[W, H], [W, 0]] if coast[0][1] < 10 else [[W, 0], [0, 0]]])], 255)
        fade = np.minimum(1, np.minimum(np.minimum(np.arange(W)[None, ::-1], np.arange(W)[None] + (0 if coast[0][1] >= 10 else 999)), np.minimum(np.arange(H)[:, None], np.arange(H)[::-1, None])) / 60)
        a[..., 3] = (cv2.GaussianBlur(fill, (0, 0), 2) * .34 * fade).astype(np.uint8); p = Image.fromarray(a, 'RGBA')
        o = np.zeros((H, W, 4), np.uint8)
        for k, (off, al) in enumerate([(0, 200), (10, 105), (21, 65), (34, 38)]):
            q = pts + ([off, 0] if coast[0][1] < 10 else [0, -off]); l = np.zeros((H, W), np.uint8); cv2.polylines(l, [q.astype(np.int32)], False, al, 2 if not k else 1, cv2.LINE_AA); o[..., 3] = np.maximum(o[..., 3], l)
        rnd = random.Random(5)
        for _ in range(60):
            x, y = rnd.randrange(30, W - 70), rnd.randrange(20, H - 20)
            if not fill[max(0, y - 40):y + 30, max(0, x - 40):x + 60].all(): continue
            l = np.zeros((H, W), np.uint8)
            for j in range(3): cv2.ellipse(l, (x + 8 + j * 15, y), (8, 5), 0, 190, 350, 105, 1, cv2.LINE_AA)
            o[..., 3] = np.maximum(o[..., 3], l)
        o[..., :3] = INK; p.alpha_composite(Image.fromarray(o, 'RGBA'))
    for n, w, x, y, flip in things:
        im = hill(n, w, flip); q = Image.new('RGBA', (W, H), 0); q.paste(im, (int(x - im.width / 2), int(y - im.height))); p.alpha_composite(q)
    save(p, name)

def shore(a, b, n, amp, along):
    r = random.Random(3); out = []
    for i in range(n + 1):
        t = i / n; j = amp * np.sin(t * 9) + r.uniform(-6, 6)
        out.append((a + j, t * along) if b == 'x' else (t * along, a + j))
    return [(int(x), int(y)) for x, y in out]

west = [('massif-a', 250, 150, 160, 0), ('massif-b', 210, 370, 176, 0), ('firs-row', 150, 80, 262, 0)]
ground(1200, 460, west + [('peak-old-a', 130, 560, 140, 0), ('massif-a', 260, 760, 160, 1), ('massif-b', 230, 1000, 192, 1), ('firs-row', 150, 1115, 262, 1), ('oaks-a', 80, 590, 262, 0)], 'land')
ground(1200, 460, west + [('oaks-a', 80, 580, 262, 0)], 'shore', shore(730, 'x', 40, 30, 460))
ground(700, 640, [('massif-a', 220, 110, 130, 0), ('peak-old-a', 110, 270, 118, 0), ('massif-b', 170, 420, 142, 1), ('massif-a', 210, 590, 135, 1), ('firs-row', 130, 80, 380, 0), ('oaks-a', 70, 640, 400, 0), ('firs-row', 130, 600, 630, 1)], 'land-tall')
ground(700, 640, [('oaks-a', 70, 640, 440, 0), ('firs-row', 130, 600, 630, 1)], 'shore-tall', shore(320, 'y', 40, 16, 700))
