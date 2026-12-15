// Перевод разметки по мелким квадратам в Grid v1 (docs/grid-v1.md). Работает в браузере и в Node.
(function (root) {
  const CODES = '~.gphrsFbMw';

  // квадрат (i, j) → клетка (x, y); ряды кирпичом, нечётный сдвинут вправо
  function squareCell(i, j) {
    const y = Math.floor(j / 2);
    return [Math.floor((i + 1 - (y & 1)) / 2), y];
  }
  // клетка (x, y) → её 4 квадрата
  function cellSquares(x, y) {
    const c0 = y % 2 === 0 ? 2 * x - 1 : 2 * x;
    return [[c0, 2 * y], [c0 + 1, 2 * y], [c0, 2 * y + 1], [c0 + 1, 2 * y + 1]];
  }
  function majority(values) {
    const n = {};
    for (const v of values) if (v !== undefined && v !== null) n[v] = (n[v] || 0) + 1;
    let best = null, bc = 0;
    for (const k in n) if (n[k] > bc) { best = k; bc = n[k]; }
    return best;
  }

  // m: {grid:{size, sy?, x0, y0}, w, h, cells: [строки квадратов], towns, riverSquares, provinceSquares}
  // w, h и cells здесь — по квадратам (как отдаёт страница разметки)
  function markupToGrid(m, opt = {}) {
    const C = m.w, R = m.h, h = Math.ceil(R / 2), w = Math.floor(C / 2) + 1;
    const sq = (i, j) => (i >= 0 && j >= 0 && i < C && j < R) ? m.cells[j][i] : undefined;
    const cells = [];
    for (let y = 0; y < h; y++) {
      let row = '';
      for (let x = 0; x < w; x++) {
        const v = majority(cellSquares(x, y).map(([i, j]) => sq(i, j)).filter(c => c && c !== '?'));
        row += v || '?';
      }
      cells.push(row);
    }
    const g = { version: 1, layout: 'staggered', w, h, seed: opt.seed ?? 1502, cellSize: 128 };
    g.cells = cells;
    if (opt.edgeY) g.edgeY = opt.edgeY;

    const PS = m.provinceSquares;
    if (PS && PS.some(r => /[1-9a-z]/i.test(r))) {
      g.provinceSquares = PS;
      g.provinces = [];
      const regions = {};
      for (let y = 0; y < h; y++) {
        let row = '';
        for (let x = 0; x < w; x++) {
          const v = majority(cellSquares(x, y).map(([i, j]) => (PS[j] || '')[i]).filter(c => c && c !== '0'));
          row += cells[y][x] === '~' || !v ? '0' : v;
          if (row.slice(-1) !== '0') (regions[v] ??= { cells: [], squares: [] }).cells.push([x, y]);
        }
        g.provinces.push(row);
      }
      PS.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '0' && regions[c]) regions[c].squares.push([i, j]); }));
      g.regions = Object.keys(regions).sort().map(k => ({ id: isNaN(+k) ? k : +k, name: (opt.regionNames || {})[k] || '', ...regions[k] }));
    }

    // города: отметки рядом друг с другом (в пределах одной клетки) сводятся в один город
    const sx = m.grid.size, sy = m.grid.sy || m.grid.size, towns = [];
    for (const t of m.towns || []) {
      const near = towns.find(u => Math.abs(u.px - t.px) < 2.2 * sx && Math.abs(u.py - t.py) < 2.2 * sy && u.name === t.name);
      if (near) { near.pts.push(t); near.px = avg(near.pts, 'px'); near.py = avg(near.pts, 'py'); }
      else towns.push({ name: t.name, type: t.type, px: t.px, py: t.py, pts: [t] });
    }
    g.towns = towns.map(t => {
      const i = Math.floor((t.px - m.grid.x0) / sx), j = Math.floor((t.py - m.grid.y0) / sy);
      const [x, y] = squareCell(i, j);
      const out = { x, y, type: t.type, name: t.name };
      if (g.provinces) out.province = +g.provinces[y]?.[x] || 0;
      return out;
    });
    if (m.riverSquares?.length) {
      g.riverSquares = m.riverSquares;
      g.rivers = m.riverSquares.map(rv => {
        const out = [];
        for (const [i, j] of rv) { const c = squareCell(i, j), l = out[out.length - 1]; if (!l || l[0] !== c[0] || l[1] !== c[1]) out.push(c); }
        return out;
      });
    }
    g.levels = {};
    return g;
  }
  function avg(a, k) { return a.reduce((s, t) => s + t[k], 0) / a.length; }

  const api = { CODES, squareCell, cellSquares, markupToGrid };
  if (typeof module !== 'undefined') module.exports = api; else root.GridConvert = api;
})(this);
