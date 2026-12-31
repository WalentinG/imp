#!/usr/bin/env python3
"""Брошенный якорь: art/map/thing-anchor.webp. Кованое железо и дубовый шток над водой, лапы видны сквозь воду, у ватерлинии пена. Канат рисует карта (`landingMarks.ts`)."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'map', 'thing-anchor.webp')
SIZE, FINE = 256, 4
N = SIZE * FINE
rnd = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N] / FINE
TILT = np.radians(20)
WATER = 142  # ватерлиния


def turn(points):
    """Из координат якоря (кольцо вверху, пятка внизу) на картинку."""
    c, s = np.cos(TILT), np.sin(TILT)
    return [(128 + c * x - s * y, 122 + s * x + c * y) for x, y in points]


def rod(points, radii):
    """Высота круглого прута вдоль ломаной; толщина меняется от точки к точке."""
    high = np.zeros((N, N))
    points = turn(points)
    for (ax, ay), (bx, by), ra, rb in zip(points, points[1:], radii, radii[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        r = ra + (rb - ra) * t
        d2 = (X - ax - t * dx) ** 2 + (Y - ay - t * dy) ** 2
        high = np.maximum(high, np.sqrt(np.maximum(r * r - d2, 0)))
    return high


def plate(points, thick):
    """Плоская лапа с фаской."""
    points = turn(points)
    inside = np.full((N, N), 1e9)
    for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
        inside = np.minimum(inside, ((bx - ax) * (Y - ay) - (by - ay) * (X - ax)) / np.hypot(bx - ax, by - ay))
    return np.clip(inside * 1.1, 0, thick)


def noise(size):
    n = gaussian_filter(rnd.standard_normal((N, N)), size * FINE)
    return n / n.std()


def lit(high, color, rough):
    """Свет слева сверху, как у кораблей."""
    gy, gx = np.gradient(gaussian_filter(high, FINE * .7) + rough, 1 / FINE)
    n = np.dstack([-gx, -gy, np.ones_like(gx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    way = np.array([-.5, -.66, .56])
    way = way / np.linalg.norm(way)
    glow = np.clip(n @ way, 0, 1)
    half = way + np.array([0, 0, 1])
    half /= np.linalg.norm(half)
    shine = np.clip(n @ half, 0, 1) ** 22
    return np.asarray(color) * (.26 + 1.05 * glow)[..., None] + 105 * shine[..., None]


angles = np.linspace(np.radians(12), np.radians(168), 15)
arms = [(70 * np.cos(a), 12 + 66 * np.sin(a)) for a in angles]
wide = [5.5 + 5 * np.sin(a) for a in angles]
ring = [(15 * np.cos(a), -92 + 15 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 25)]
iron = np.maximum.reduce([
    rod([(0, -76), (0, 78)], [6.5, 9.5]), rod(arms, wide), rod(ring, [3.6] * 25), rod([(0, 72), (0, 86)], [10, 5]),
    plate([(84, 4), (66, 44), (44, 34), (62, 12)], 6), plate([(-84, 4), (-62, 12), (-44, 34), (-66, 44)], 6),
])
oak = rod([(-58, -50), (0, -60), (58, -70)], [6.5, 10, 6.5])
bands = np.maximum(rod([(-24, -49), (-20, -65)], [4, 4]), rod([(20, -56), (24, -73)], [4, 4]))
rust = np.clip(noise(6) * .3 + .08, 0, .6)[..., None]
metal = lit(iron, np.array([128, 131, 138]) * (1 - rust) + np.array([142, 98, 66]) * rust, noise(1.6) * .16)
grain = noise(.8)
wood = lit(oak, np.array([158, 106, 58]) + 9 * grain[..., None], grain * .1)
hoop = lit(np.where(bands > 0, np.maximum(bands + 5, oak), 0), [88, 88, 94], noise(1) * .2)

rgb, on = metal, iron > 0
for paint, there in ((wood, oak > 0), (hoop, (bands > 0) & (oak > 0))):
    rgb = np.where(there[..., None], paint, rgb)
    on = on | there
alpha = gaussian_filter(on.astype(float), FINE * .45)
# Тёмная кромка, как у прочих рисунков карты.
rim = np.clip(gaussian_filter(on.astype(float), FINE * 1.3) * 2.6, 0, 1)
rgb = rgb * alpha[..., None] + np.array([24, 17, 12]) * (1 - alpha[..., None])
alpha = np.maximum(alpha, rim * .85)

# Под водой: рябь, синева, глубже — слабее.
wave = 1.8 * np.sin(Y / 4.6 + 1.3 * np.sin(X / 17)) * np.clip((Y - WATER) / 25, 0, 1)
at = [Y * FINE, (X + wave) * FINE]
deep = np.clip((Y - WATER) / 85, 0, 1)
line = WATER + 1.5 * np.sin(X / 9) + 1.1 * np.sin(X / 4.1 + 1)
under = 1 / (1 + np.exp(-(Y - line) * 1.6))
wet = np.dstack([map_coordinates(rgb[..., c], at, order=1) for c in range(3)])
wet_on = map_coordinates(alpha, at, order=1)
tint = (.12 + .34 * deep)[..., None]
wet = wet * 1.25 * (1 - tint) + np.array([58, 150, 168]) * tint
rgb = rgb * (1 - under[..., None]) + wet * under[..., None]
alpha = alpha * (1 - under) + wet_on * (1 - .3 * deep) * under

# Светлая вода вокруг лап: на тёмном море якорь не теряется.
pool = np.exp(-(((X - 112) / 74) ** 2 + ((Y - 178) / 44) ** 2) ** 1.5) * .62 * under
light = np.array([62, 158, 172])
total = alpha + pool * (1 - alpha)
rgb = (rgb * alpha[..., None] + light * (pool * (1 - alpha))[..., None]) / np.maximum(total, 1e-6)[..., None]
alpha = total

# Пена: кольца расходятся от веретена.
cx, cy = turn([(0, (WATER - 122) / np.cos(TILT))])[0]
torn = np.clip(noise(1.5) * .55 + .72, 0, 1)
foam = np.zeros((N, N))
for x, y, rings in ((cx, cy, ((15, 5.5, 1), (32, 3, .72), (50, 2.2, .42))), (62, WATER + 1, ((15, 5, 1), (28, 2.6, .5)))):
    far = np.hypot(X - x, (Y - y) / .34) + 2.4 * noise(3.2)
    for r, width, power in rings:
        foam = np.maximum(foam, power * np.exp(-((far - r) / width) ** 2))
back = (Y < cy - 1) & on  # дальняя дуга — за железом
foam = np.clip(foam * torn * 1.25, 0, 1) * np.where(back, 0, 1)
total = foam + alpha * (1 - foam)
rgb = (np.array([240, 249, 250]) * foam[..., None] + rgb * (alpha * (1 - foam))[..., None]) / np.maximum(total, 1e-6)[..., None]
image = np.dstack([np.clip(rgb, 0, 255), total * 255])
pre = image.copy()
pre[..., :3] *= total[..., None]
small = pre.reshape(SIZE, FINE, SIZE, FINE, 4).mean((1, 3))
small[..., :3] /= np.maximum(small[..., 3:] / 255, 1e-6)
Image.fromarray(np.clip(small, 0, 255).astype('uint8'), 'RGBA').save(OUT, quality=88, method=6)
print('кольцо', *[round(float(v) / SIZE, 3) for v in turn([(0, -92)])[0]])
