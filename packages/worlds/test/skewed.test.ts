// Ь27: нарочно перекошенные миры для турнира.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CellId } from '@imp/rules/board';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { createGame } from '@imp/rules';
import { makeCountries } from '../src/countries.ts';
import { makeSkewed } from '../src/index.ts';
import { priceStart } from '../src/price.ts';
import { voyagesOf } from '../src/sail.ts';
import { made } from './maps.ts';

const skewed = Array.from({ length: 20 }, (_, i) => made(makeSkewed(1 + 10 * i)));

test('Ь27: перекошенный мир — разброс 20–40% по настоящей руде, склад у всех равный, тот же номер даёт тот же мир', () => {
  for (const { board, countries, tribes, grid, options, seed, report } of skewed) {
    assert.ok(report.spread >= 0.2 && report.spread <= 0.4, `мир ${report.world}: ${report.spread}`);
    const { deposits } = createGame(grid, options, seed).state.modules[CIVILIANS] as CiviliansState;
    assert.equal(priceStart(board, countries, (id) => id in deposits, voyagesOf(board, countries, tribes.map((t) => t.provinces))).spread, report.spread);
    for (const part of Object.values(options.modules!)) assert.equal('extra' in (part as object), false);
  }
  const { grid, options, seed, report } = skewed[0]!;
  assert.deepEqual(makeSkewed(1), { grid, options, seed, report });
});

test('Ь27: без Ь22 — у каждой страны ровно та земля, что вышла при первом делении', () => {
  for (const { report, countries } of skewed) {
    const first = new Map(makeCountries(report.world).countries.map(({ name, cells }) => [name, [...cells].sort((a, b) => a - b)]));
    for (const { name, cells } of countries) assert.deepEqual([...cells].sort((a, b) => a - b), first.get(name), `мир ${report.world}, ${name}`);
  }
});

test('Ь27: минимум Ь14–Ь16 у перекошенных миров тот же', () => {
  for (const { board, countries, grid, options, seed } of skewed) {
    const { deposits } = createGame(grid, options, seed).state.modules[CIVILIANS] as CiviliansState;
    const code = (id: CellId): string => board.cells[id]!.code;
    for (const { power, capital, cells } of countries) {
      if (!power) continue;
      const ring = board.cells[capital]!.neighbors;
      const food = ring.reduce((sum, id) => sum + Number(board.cells[id]!.terrain!.water || board.cells[id]!.river) + Number('gp'.includes(code(id))), 0);
      assert.ok(food >= 6);
      const own = new Set(cells);
      const far = new Map([[capital, 0]]);
      for (const [id, steps] of far) for (const n of board.cells[id]!.neighbors) if (own.has(n) && !far.has(n)) far.set(n, steps + 1);
      const near = [...far].filter(([, steps]) => steps === 2 || steps === 3).map(([id]) => code(id));
      assert.ok(near.filter((c) => c === 'F').length >= 2 && near.includes('h'));
      for (const ore of ['iron', 'coal']) assert.ok(cells.some((id) => deposits[id] === ore));
    }
  }
});
