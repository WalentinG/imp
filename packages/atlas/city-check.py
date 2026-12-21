# python3 city-check.py [папка]  — новые слои городов 512×512 против нынешних 256×256 из assets/cities.
# Для каждого файла: совпадение силуэта (IoU, нужно ≥ 0.93) и сдвиг рамки силуэта в точках 512 (нужно ≤ 4).
# Кадр «старый ×2 | новый» по всем слоям — в /tmp/city-check.png.
import sys, os
from PIL import Image

new_dir = sys.argv[1] if len(sys.argv) > 1 else 'samples/cities-512'
files = sorted(f for f in os.listdir(new_dir) if f.endswith('.png'))
cell, bad, rows = 256, [], []
for name in files:
    new = Image.open(os.path.join(new_dir, name)).convert('RGBA')
    old = Image.open(os.path.join('assets/cities', name)).convert('RGBA').resize((512, 512), Image.LANCZOS)
    if new.size != (512, 512):
        bad.append(f'{name}: {new.size}, нужен 512×512'); continue
    a, b = (im.getchannel('A').point(lambda v: 255 if v > 40 else 0) for im in (old, new))
    pa, pb = a.tobytes(), b.tobytes()
    inter = sum(1 for x, y in zip(pa, pb) if x and y)
    union = sum(1 for x, y in zip(pa, pb) if x or y) or 1
    shift = max(abs(p - q) for p, q in zip(a.getbbox() or (0,) * 4, b.getbbox() or (0,) * 4))
    kb = os.path.getsize(os.path.join(new_dir, name)) // 1024
    ok = inter / union >= .93 and shift <= 4 and kb <= 300
    print(f"{'ok ' if ok else 'BAD'} {name:24} IoU {inter / union:.3f}  сдвиг {shift:3}  {kb} КБ")
    if not ok: bad.append(name)
    rows.append((old, new))
sheet = Image.new('RGB', (cell * 2, cell * max(1, len(rows))), (96, 120, 70))
for i, (old, new) in enumerate(rows):
    for j, im in enumerate((old, new)):
        sheet.paste(im.resize((cell, cell)), (j * cell, i * cell), im.resize((cell, cell)))
sheet.save('/tmp/city-check.png')
print('кадр: /tmp/city-check.png;', 'всё совпало' if not bad else 'поправить: ' + ', '.join(bad))
sys.exit(1 if bad else 0)
