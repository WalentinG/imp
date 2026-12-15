#!/usr/bin/env python3
"""Черновая разметка скриншота карты Imperialism II.

python3 tools/detect.py картинка.png [черновик.json] [--tx 241.7 --ty 181.5 --cx 744.5 --cy 470]

1. Шаг сетки ищется по одинаковым спрайтам полей (жёлтые пятна): клетки стоят кирпичом,
   поэтому сдвиги между полями кратны половине клетки по ширине и целой клетке по высоте.
   Если полей мало, шаг и центр одной клетки задаются руками (--tx --ty --cx --cy).
2. Каждая клетка получает черновой вид по цветам: море, пашня, горы, болото, лес, стада.
3. Результат — JSON разметки по квадратам, как у страницы разметки (кнопка «Загрузить из поля»).
   Его надо проверить и поправить глазами.
"""
import sys, json, argparse
import numpy as np, cv2

def masks(o):
    f = o.astype(int); b, g, r = f[..., 0], f[..., 1], f[..., 2]
    lum = (r + g + b) / 3; sat = np.max(f, 2) - np.min(f, 2)
    sea = ((b > r + 25) & (b > g) & (r < 100)).astype(np.uint8)
    sea = cv2.morphologyEx(sea, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    return dict(
        sea=sea.astype(np.float32),
        yellow=((r > 150) & (g > 120) & (b < 100)).astype(np.float32),
        white=((r > 165) & (g > 165) & (b > 150)).astype(np.uint8),
        cow=((r > 110) & (r > g + 30) & (b < 80) & (g < 110)).astype(np.uint8),
        mount=((lum < 100) & (r >= g - 4) & (b < r + 5) & (sat < 70)).astype(np.float32),
        dark=((g < 120) & (g > r + 15) & (b < 90)).astype(np.float32),
        lum=lum.astype(np.float32))

def estimate(o, m):
    y = cv2.morphologyEx(m['yellow'].astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, l, st, c = cv2.connectedComponentsWithStats(y)
    big = [s for s in st[1:] if s[4] > 0.002 * o.shape[0] * o.shape[1]]
    if len(big) < 3: raise SystemExit('Мало полей для поиска шага: задай --tx --ty --cx --cy')
    # одинаковые спрайты полей: самая большая группа с шириной в пределах 5%
    groups = [[t for t in big if abs(t[2] - s[2]) <= 0.05 * s[2] and abs(t[3] - s[3]) <= 0.08 * s[3]] for s in big]
    one = max(groups, key=len)
    if len(one) < 2: raise SystemExit('Нет повторяющихся полей: задай --tx --ty --cx --cy')
    wmed = np.median([s[2] for s in one]); hmed = np.median([s[3] for s in one])
    L = np.array([s[0] for s in one], float); T = np.array([s[1] for s in one], float)
    dx = (L[:, None] - L[None]).ravel(); dy = (T[:, None] - T[None]).ravel()
    best = None; cands = []
    for tx in np.arange(0.9 * wmed, 1.3 * wmed, 0.25):
        hx = dx / (tx / 2); ex = np.abs(hx - np.round(hx)).mean()
        for ty in np.arange(0.65 * tx, 1.15 * tx, 0.25):          # клетка на экране от сжатой по высоте до квадратной
            ry = dy / ty; ey = np.abs(ry - np.round(ry)).mean()
            par = (np.round(hx) % 2 != np.round(ry) % 2).mean()       # кладка кирпичом
            cands.append((ex + ey + par, tx, ty))
    _, tx, ty = min(cands)
    s = one[0]
    return tx, ty, s[0] + s[2] / 2, s[1] + s[3] / 2

def classify(m, sl, cnt):
    if m['sea'][sl].mean() > 0.5: return '~'
    if m['yellow'][sl].mean() > 0.18: return 'g'
    if m['mount'][sl].mean() > 0.30: return 'M'
    if cnt(m['cow'], 8, 300) >= 4 and m['sea'][sl].mean() < 0.2: return 'p'
    if cnt(m['white'], 8, 300) >= 3 and m['sea'][sl].mean() < 0.2: return 'h'
    lum = m['lum'][sl]
    if m['dark'][sl].mean() > 0.30:
        return 'F' if lum.std() > 22 else 'w'                   # лес пёстрый, болото ровное
    if m['dark'][sl].mean() > 0.12 and lum.std() > 22: return 's'
    return '.'

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('image'); ap.add_argument('out', nargs='?')
    for k in ('tx', 'ty', 'cx', 'cy'): ap.add_argument('--' + k, type=float)
    a = ap.parse_args()
    o = cv2.imread(a.image); H, W = o.shape[:2]; m = masks(o)
    if a.tx: tx, ty, cx, cy = a.tx, a.ty, a.cx, a.cy
    else: tx, ty, cx, cy = estimate(o, m)
    qx, qy = tx / 2, ty / 2
    # эталонная клетка (центр cx, cy) → начало сетки квадратов
    ry = int(np.floor(cy / ty)); y0 = cy - (2 * ry + 1) * qy
    if ry % 2 == 0: rx = int(np.floor(cx / tx)); x0 = cx - 2 * rx * qx
    else: rx = int(np.floor((cx - qx) / tx)); x0 = cx - (2 * rx + 1) * qx
    # начало сетки ближе к левому верхнему углу картинки; сдвиг на ряд меняет чётность рядов, поэтому x сдвигается на полклетки
    while y0 > qy: y0 -= ty; x0 += qx
    while y0 <= -qy: y0 += ty; x0 -= qx
    while x0 > qx: x0 -= tx
    while x0 <= -qx: x0 += tx
    C = int(np.ceil((W - x0) / qx)); R = int(np.ceil((H - y0) / qy)); h = R // 2 + R % 2; w = C // 2 + 1
    rows = [['?'] * C for _ in range(R)]
    for y in range(h):
        for x in range(w):
            c0 = 2 * x - 1 if y % 2 == 0 else 2 * x
            px0, py0 = x0 + c0 * qx, y0 + 2 * y * qy
            X0, Y0, X1, Y1 = int(max(0, px0)), int(max(0, py0)), int(min(W, px0 + tx)), int(min(H, py0 + ty))
            if X1 - X0 < tx * 0.4 or Y1 - Y0 < ty * 0.4: continue
            sl = np.s_[Y0:Y1, X0:X1]
            def cnt(mask, amin=4, amax=400):
                n, l, st, _ = cv2.connectedComponentsWithStats(np.ascontiguousarray(mask[sl]))
                return sum(1 for k in range(1, n) if amin <= st[k][4] <= amax)
            c = classify(m, sl, cnt)
            for i, j in ((c0, 2 * y), (c0 + 1, 2 * y), (c0, 2 * y + 1), (c0 + 1, 2 * y + 1)):
                if 0 <= i < C and 0 <= j < R: rows[j][i] = c
    out = {'image': {'w': W, 'h': H}, 'grid': {'size': round(qx, 2), 'sy': round(qy, 2), 'x0': round(x0, 2), 'y0': round(y0, 2), 'k': 2},
           'w': C, 'h': R, 'cells': [''.join(r) for r in rows], 'towns': [], 'riverSquares': [], 'provinceSquares': ['0' * C] * R}
    s = json.dumps(out, ensure_ascii=False, indent=1)
    if a.out: open(a.out, 'w').write(s)
    else: print(s)
    print(f'клетка {tx:.1f}×{ty:.1f}, сетка {w}×{h}', file=sys.stderr)

if __name__ == '__main__': main()
