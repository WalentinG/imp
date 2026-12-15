# Переносит опору спрайтов в середину пятна основания: для объектов, которые лежат на земле или вытянуты по диагонали
# (берег, гребни, отроги), опора «середина нижней кромки» из cut_grid.py уезжает вбок.
# Запуск: python3 tools/center_anchor.py <meta.json> <набор> <столбцов> <высота объекта в строке 0> <в строке 1> …
# Высота объекта в точках: 0 для плоских, около 45 для гребня. Опора ставится в середину по ширине и на (высота спрайта + высота объекта) / 2 по вертикали.
import json, sys
p, name, cols, lifts = sys.argv[1], sys.argv[2], int(sys.argv[3]), [float(x) for x in sys.argv[4:]]
m = json.load(open(p))
for n, s in enumerate(m[name]):
    lift = lifts[min(n // cols, len(lifts) - 1)]
    s[5], s[6] = s[3] // 2, int(min(s[4] - 3, (s[4] + lift) / 2))
json.dump(m, open(p, 'w')); print(name, [s[5:7] for s in m[name]])
