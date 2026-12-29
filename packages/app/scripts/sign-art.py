#!/usr/bin/env python3
"""Перо с росчерком для кнопки-подписи: python3 scripts/sign-art.py > art/shell/sign.svg"""
from math import atan2, cos, hypot, pi, sin

INK = '#33200f'

def bez(p, t):
    u = 1 - t
    return tuple(u**3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t**3 * d for a, b, c, d in zip(*p))

def trace(chain, n):
    return [bez(p, i / n) for p in chain for i in range(n)] + [chain[-1][3]]

def turn(pts, i):
    a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
    return atan2(b[1] - a[1], b[0] - a[0])

def poly(pts):
    return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z'

# Росчерк: толщина зависит от наклона линии, как у расщеплённого пера.
line = trace([((4, 80), (36, 62), (96, 62), (132, 70)), ((132, 70), (100, 66), (52, 72), (36, 86)), ((36, 86), (30, 96), (56, 97), (72, 85)),
              ((72, 85), (84, 74), (70, 70), (66, 78)), ((66, 78), (62, 92), (92, 95), (112, 90)), ((112, 90), (128, 86), (140, 85), (152, 82))], 22)
line = [(x, 82 + (y - 62) * .43) for x, y in line]  # росчерк лежит под словом, а не на нём
left, right = [], []
for i, (x, y) in enumerate(line):
    a = turn(line, i)
    w = (0.45 + 1.25 * abs(sin(a + pi / 5)) ** 1.4) * min(1, i / 14 + .15)
    left.append((x + sin(a) * w, y - cos(a) * w)); right.append((x - sin(a) * w, y + cos(a) * w))
stroke = poly(left + right[::-1])

# Перо: стержень, опахало с двух сторон, бородки штрихами.
shaft = trace([((152, 90.6), (163, 68), (180, 37), (221, 5))], 80)
START = 24
def edge(i, side):
    t = (i - START) / (80 - START)
    wide = (11 if side < 0 else 7.5) * (sin(pi * min(1, t ** .62)) ** .62) * (1 + .05 * sin(i * 1.9))
    if side < 0 and i in (41, 42, 58): wide *= .62
    if side > 0 and i in (50, 51): wide *= .55
    a = turn(shaft, i) + side * .62  # бородки смотрят к концу пера
    x, y = shaft[i]
    return x + cos(a) * wide * 1.55, y + sin(a) * wide * 1.55
upper = [edge(i, -1) for i in range(START, 81)]
lower = [edge(i, 1) for i in range(START, 81)]
barbs = ''.join(f'M{shaft[i][0]:.1f} {shaft[i][1]:.1f}L{e[0]:.1f} {e[1]:.1f}' for i in range(START + 2, 79, 2) for e in (edge(i, -1), edge(i, 1)))
shade = poly([shaft[i] for i in range(START, 81)] + lower[::-1])
spine = 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in shaft[4:78:3])
nib = poly([(152, 90.6), (153.2, 84), (157, 81.6), (156.4, 85.8)])
print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 228 100"><path d="{stroke}" fill="{INK}"/>'
      f'<g stroke-linejoin="round" stroke-linecap="round"><path d="{poly(upper + lower[::-1])}" fill="#fbf3dc" stroke="{INK}" stroke-width="1.3"/><path d="{shade}" fill="#b99a68" fill-opacity=".55"/>'
      f'<path d="{barbs}" fill="none" stroke="{INK}" stroke-width=".5" stroke-opacity=".75"/><path d="{spine}" fill="none" stroke="{INK}" stroke-width="2.6"/><path d="{spine}" fill="none" stroke="#f3e2b8" stroke-width="1"/><path d="{nib}" fill="{INK}"/></g></svg>')
