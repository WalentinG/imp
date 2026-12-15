// Проверка сетки Grid v1 по формату и по правилам игры. Возвращает список замечаний; пустой — всё в порядке.
(function (root) {
  const LIMIT = { '~': 0, '.': 0, g: 4, p: 4, h: 4, r: 1, s: 1, F: 4, b: 4, M: 4, w: 4 };
  function neighbors(x, y) { const a = x + (y & 1) - 1; return [[x - 1, y], [x + 1, y], [a, y - 1], [a + 1, y - 1], [a, y + 1], [a + 1, y + 1]]; }
  const isNb = (x, y, u, v) => neighbors(x, y).some(([i, j]) => i === u && j === v);

  function checkGrid(g) {
    const out = [], bad = m => out.push(m);
    const { w, h, cells = [] } = g;
    if (g.version !== 1 || g.layout !== 'staggered') bad('формат: нужен version 1 и layout staggered');
    if (cells.length !== h || cells.some(r => r.length !== w)) bad(`cells: нужно ${h} строк по ${w} символов`);
    const at = (x, y) => (cells[y] || '')[x];
    const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    cells.forEach((r, y) => [...r].forEach((c, x) => { if (!(c in LIMIT) && c !== '?') bad(`клетка ${x},${y}: неизвестный код «${c}»`); }));
    for (const [k, v] of Object.entries(g.levels || {})) {
      const [x, y] = k.split(',').map(Number), c = at(x, y);
      if (!inside(x, y)) bad(`уровень ${k}: клетка вне сетки`);
      else if (v > (LIMIT[c] ?? 0)) bad(`уровень ${k}: ${v}, а на клетке «${c}» предел ${LIMIT[c] ?? 0}`);
    }
    for (const t of g.towns || []) {
      if (!inside(t.x, t.y)) bad(`город ${t.name}: вне сетки`);
      else if (at(t.x, t.y) === '~') bad(`город ${t.name}: стоит в море`);
    }
    if ((g.towns || []).filter(t => t.type === 'capital').length > 1 && !g.allowManyCapitals) bad('больше одной столицы');
    (g.rivers || []).forEach((rv, n) => rv.forEach(([x, y], k) => {
      if (!inside(x, y)) bad(`река ${n + 1}: клетка ${x},${y} вне сетки`);
      if (k && !isNb(x, y, ...rv[k - 1])) bad(`река ${n + 1}: ${rv[k - 1]} и ${x},${y} не соседи`);
    }));
    (g.riverSquares || []).forEach((rv, n) => rv.forEach(([i, j], k) => {
      if (k && Math.abs(i - rv[k - 1][0]) + Math.abs(j - rv[k - 1][1]) !== 1) bad(`река ${n + 1}: квадраты ${rv[k - 1]} и ${i},${j} не касаются стороной`);
    }));
    for (const [x, y, u, v] of g.roads || []) {
      if (!isNb(x, y, u, v)) bad(`дорога ${x},${y}–${u},${v}: клетки не соседи`);
      if (at(x, y) === '~' || at(u, v) === '~') bad(`дорога ${x},${y}–${u},${v}: через море`);
    }
    const riverCells = new Set((g.rivers || []).flat().map(String));
    for (const p of g.ports || []) {
      const water = neighbors(p.x, p.y).some(([i, j]) => at(i, j) === '~') || riverCells.has(p.x + ',' + p.y);
      if (at(p.x, p.y) === '~') bad(`порт ${p.x},${p.y}: стоит в море, нужна клетка суши у воды`);
      else if (!water) bad(`порт ${p.x},${p.y}: рядом нет моря или реки`);
      if (['h', 'b', 'M'].includes(at(p.x, p.y))) bad(`порт ${p.x},${p.y}: на холмах и в горах порт строить нельзя`);
    }
    if (g.provinces && g.regions) for (const r of g.regions) for (const [x, y] of r.cells)
      if (String(g.provinces[y]?.[x]) !== String(r.id)) bad(`область ${r.id}: клетка ${x},${y} в provinces записана как ${g.provinces[y]?.[x]}`);
    return out;
  }
  const api = { LIMIT, neighbors, checkGrid };
  if (typeof module !== 'undefined') module.exports = api; else root.GridCheck = api;
})(this);
