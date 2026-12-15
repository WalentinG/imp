// Запускает прежний генератор (код страницы от 14.12.2026, до выноса в пакет) без браузера
// и отдаёт мир в том же виде, что snapshot() нового пакета. Нужен только для сверки.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../test/legacy/page-2026-12-14.js', import.meta.url));

/**
 * @param {object|null} dmath  если задан, прежний код считает exp/sin/cos/pow/hypot и квадраты так же, как новый пакет:
 *                             тогда результаты обязаны совпасть до бита. Без него считает штатным Math.
 */
export function loadLegacy(dmath) {
  let code = readFileSync(SRC, 'utf8');
  const M = Object.create(Math);
  let sq = (v) => v ** 2;
  if (dmath) {
    M.exp = dmath.exp; M.sin = dmath.sin; M.cos = dmath.cos; M.pow = dmath.pow; M.hypot = dmath.hypot;
    sq = dmath.sq;
  }
  // (выражение)**2 → __sq(выражение): оператор ** нельзя подменить через Math
  const before = code;
  code = code.replace(/(\((?:[^()]|\([^()]*\))*\))\*\*2/g, '__sq$1');
  if (code === before || code.includes('**')) throw new Error('не все ** заменены');
  const el = () => ({ value: '', textContent: '', dataset: {}, style: {}, classList: { toggle() {} }, addEventListener() {}, appendChild() {}, setAttribute() {}, getContext() { return null; } });
  const document = { getElementById: el, createElement: el, querySelectorAll: () => [] };
  class Image { set src(_v) {} }
  const dumpSrc = `
  return function dump(seed, kind, ly) {
    const setLY = (a) => { for (const k in LY) delete LY[k]; a.forEach((k) => (LY[k] = 1)); };
    setLY(ly); genWorld(seed, kind);
    const H = heightFn(); RI = null; const raw = relItems(H); const D = distField();
    const ref = new Map(); for (const set in SP) SP[set].forEach((s, index) => ref.set(s, [set, index]));
    const items = raw.map((it) => {
      const [set, index] = ref.get(it.s);
      const role = it.g === 'ov' ? 'massif' : it.g === 'rockp' ? 'rock' : 'c' in it ? 'plant' : 'placed';
      return { set, index, x: it.x, z: it.z, scale: it.sc, role, tint: it.c || null, coastal: !!it.cs, layer: 0, _it: it };
    });
    for (const o of items) { for (const L of [2, 9, 10, 11, 12, 13, 14]) { setLY(L === 2 ? [2, 4] : [L]); if (showItem(o._it)) { o.layer = L; break; } } delete o._it; }
    setLY(ly);
    const heights = [], shore = [], coast = [];
    for (let j = 0; j <= ROWS * 4; j++) for (let i = 0; i <= COLS * 4; i++) { const x = i / 4, z = j / 4, s = D.at(x, z); heights.push(H(x, z)); shore.push(s); coast.push(gentle(x, z), beach(x, z), islet(x, z, s), distSK(x, z)); }
    return {
      cols: COLS, rows: ROWS, ridges: SK, rivers: RIVERS, roads: ROADS,
      massifs: MO.map((o) => ({ set: o[0], index: o[1], x: o[2], z: o[3], scale: o[4], snow: !!o[5] })),
      placements: O.map((o) => ({ set: o[0], index: o[1], x: o[2], z: o[3], scale: o[4] })),
      items, heights, shore, coast,
    };
  };`;
  const make = new Function('Math', '__sq', 'document', 'window', 'location', 'Image', code + dumpSrc);
  return make(M, sq, document, {}, { search: '' }, Image);
}

/** Слои страницы → слои пакета. */
export const lyToLayers = (ly) => ({ relief: ly.includes(2), erosion: ly.includes(3), coast: ly.includes(6), rivers: ly.includes(8) });

/** Тот же вид для мира из нового пакета. */
export function snapshot(w) {
  const heights = [], shore = [], coast = [];
  for (let j = 0; j <= w.rows * 4; j++) for (let i = 0; i <= w.cols * 4; i++) {
    const x = i / 4, z = j / 4, s = w.shore.at(x, z);
    heights.push(w.heightAt(x, z)); shore.push(s); coast.push(w.gentle(x, z), w.beach(x, z), w.islet(x, z, s), w.ridgeDistance(x, z));
  }
  return {
    cols: w.cols, rows: w.rows, ridges: w.ridges, rivers: w.rivers, roads: w.roads,
    massifs: w.massifs.map((o) => ({ set: o.set, index: o.index, x: o.x, z: o.z, scale: o.scale, snow: o.snow })),
    placements: w.placements.map((o) => ({ set: o.set, index: o.index, x: o.x, z: o.z, scale: o.scale })),
    items: w.items.map((o) => ({ set: o.set, index: o.index, x: o.x, z: o.z, scale: o.scale, role: o.role, tint: o.tint || null, coastal: !!o.coastal, layer: o.layer })),
    heights, shore, coast,
  };
}

/** Первое расхождение двух значений: путь и пара значений; null, если равны. tol 0 значит побитово. */
export function firstDiff(a, b, tol = 0, path = '') {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Object.is(a, b) || a === b) return null;
    if (tol && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))) return null;
    return { path, a, b };
  }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b ? null : { path, a, b };
  if (Array.isArray(a) !== Array.isArray(b)) return { path, a: 'array?', b: 'array?' };
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return { path: path + '.length', a: ka.length, b: kb.length };
  for (const k of ka) { const d = firstDiff(a[k], b[k], tol, path + '.' + k); if (d) return d; }
  return null;
}

/** Наибольшее относительное отклонение чисел при одинаковой структуре; Infinity, если структура разная. */
export function maxDev(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b));
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b ? 0 : Infinity;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return Infinity;
  let m = 0;
  for (const k of ka) m = Math.max(m, maxDev(a[k], b[k]));
  return m;
}
