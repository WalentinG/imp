// Ь16, Ь22–Ь26, Ь48: отбраковка — ровный мир.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { borders, type CellId } from '@imp/rules/board';
import { START_STOCK, type Bundle } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { createGame } from '@imp/rules';
import { evenAreas } from '../src/areas.ts';
import { evenCells } from '../src/cells.ts';
import { makeCountries } from '../src/countries.ts';
import { makeDraft, priceOf, type Draft, type Nation } from '../src/draft.ts';
import { NEIGHBORS } from '../src/field.ts';
import { Refusal, makeWorld } from '../src/index.ts';
import { KITS } from '../src/kits.ts';
import { priceStart } from '../src/price.ts';
import { voyagesOf } from '../src/sail.ts';
import { extraStock } from '../src/stock.ts';
import { raiseWalls, sealed } from '../src/walls.ts';
import { makeNewWorld } from '../src/tribes.ts';
import { tryWorld } from '../src/world.ts';
import { refusals, worlds, type Made } from './maps.ts';

const depositsOf = ({ grid, options, seed }: Pick<Made, 'grid' | 'options' | 'seed'>): CiviliansState['deposits'] =>
  (createGame(grid, options, seed).state.modules[CIVILIANS] as CiviliansState).deposits;
const powersOf = (draft: Draft): Nation[] => draft.nations.filter((n) => n.power);
const areasOf = (draft: Draft): Map<string, number> => new Map(powersOf(draft).map((n) => [n.name, n.cells.size]));

/** Те же шаги, что у мира, но порознь: до отбраковки, после Ь22 с Ь48, после Ь23. */
const steps = worlds.slice(0, 20).map(({ report: { world } }) => {
  const { land, plans, countries, divide } = makeCountries(world);
  const west = makeNewWorld(world, land);
  const raw = makeDraft(world, land, countries, west, 0);
  const areas = evenAreas(world, land, plans, countries, divide, west);
  return { raw, areas, cells: evenCells(areas) };
});

test('Ь16: в земле каждой державы есть железо и уголь', () => {
  for (const world of worlds) {
    const deposits = depositsOf(world);
    for (const { name, power, cells } of world.countries) if (power) for (const ore of ['iron', 'coal']) assert.ok(cells.some((id) => deposits[id] === ore), `${name}: нет ${ore}`);
  }
});

test('Ь22: земля переходит от дорогих держав к дешёвым, сумма и Англия прежние, разброс не растёт', () => {
  let moved = 0;
  for (const { raw, areas } of steps) {
    const [before, after] = [areasOf(raw), areasOf(areas.draft)];
    assert.ok(areas.report.spread <= priceOf(raw).spread);
    assert.ok(Math.abs(before.get('england')! - after.get('england')!) <= 3);
    if ([...before].some(([name, size]) => after.get(name) !== size)) moved++;
  }
  assert.ok(moved >= steps.length / 2, `переделов ${moved}`);
  // Без отбраковки Франция дороже всех, а Португалия дешевле: одна теряет землю, другая получает.
  const gain = (name: string): number => steps.reduce((sum, { raw, areas }) => sum + areasOf(areas.draft).get(name)! - areasOf(raw).get(name)!, 0);
  assert.ok(gain('france') < 0 && gain('portugal') > 0);
});

test('Ь48: горы закрывают границы дешёвых держав: клетки только меняются местами, разброс падает, целиком не закрыт никто', () => {
  let shut = 0;
  for (const { raw } of steps) {
    const walled = raiseWalls(raw);
    if (walled.draft === raw) continue;
    shut++;
    assert.ok(walled.report.spread < priceOf(raw).spread);
    for (const { cells } of raw.nations) assert.deepEqual([...cells].map((id) => walled.draft.codes.get(id)!).sort(), [...cells].map((id) => raw.codes.get(id)!).sort());
    for (const id of raw.fixed) assert.equal(walled.draft.codes.get(id), raw.codes.get(id));
    // Каждая гора стены стоит на границе двух держав.
    const owner = (id: CellId): Nation | undefined => powersOf(raw).find((n) => n.cells.has(id));
    for (const id of walled.walls) assert.ok(walled.draft.codes.get(id) === 'M' && NEIGHBORS[id]!.some((n) => owner(n) && owner(n) !== owner(id)));
  }
  assert.ok(shut >= steps.length / 4, `миров со стеной ${shut}`);
  for (const { areas } of steps) for (const nation of areas.draft.nations) assert.ok(!sealed(areas.draft, nation));
  // То же глазами правил: у каждой страны есть открытый берег или открытая граница.
  for (const { board, countries } of worlds)
    for (const { name, provinces, cells } of countries) {
      const shore = cells.some((id) => board.cells[id]!.code !== 'M' && board.cells[id]!.neighbors.some((n) => board.cells[n]!.terrain!.water));
      assert.ok(shore || countries.some((other) => other.name !== name && other.provinces.some((p) => provinces.some((q) => borders(board, p, q)))), name);
    }
});

test('Ь23: клетка меняется только на «много» или на равнину; города, минимум и стены целы, разброс не растёт', () => {
  let even = 0;
  for (const { areas, cells } of steps) {
    assert.ok(cells.report.spread <= areas.report.spread);
    even += Number(cells.report.spread <= 0.05);
    for (const id of [...areas.draft.fixed, ...areas.walls]) assert.equal(cells.draft.codes.get(id), areas.draft.codes.get(id));
    for (const { name, power, cells: own } of areas.draft.nations)
      for (const id of own) {
        const [from, to] = [areas.draft.codes.get(id)!, cells.draft.codes.get(id)!];
        if (from === to) continue;
        const much = { england: 'F', spain: 'M', sweden: 'b', france: 'g', holland: 'p', portugal: 'h' }[name];
        assert.ok(power && (to === '.' || to === much), `${name}: ${from} → ${to}`);
      }
  }
  assert.ok(even >= steps.length / 2, `ровных ${even}`);
});

test('Ь24: разброс по настоящей руде не больше 10%, и отчёт считан по ней; номер партии — первый подходящий', () => {
  const voyagesIn = (board: Made['board'], countries: Made['countries'], tribes: Made['tribes']) => voyagesOf(board, countries, tribes.flatMap((t) => t.provinces));
  for (const { board, countries, tribes, report, ...world } of worlds) {
    const voyages = voyagesIn(board, countries, tribes);
    assert.ok(report.spread <= 0.1, `мир ${report.world}: ${report.spread}`);
    const deposits = depositsOf(world);
    const { powers, spread } = priceStart(board, countries, (id) => id in deposits, voyages);
    assert.deepEqual([powers, spread], [report.powers, report.spread]);
  }
  for (const { board, countries, tribes, options, grid, seed } of worlds.slice(0, 10)) {
    const voyages = voyagesIn(board, countries, tribes);
    for (let n = 1; n < seed; n++) {
      const deposits = depositsOf({ grid, options, seed: n });
      const enough = countries.every((c) => !c.power || ['iron', 'coal'].every((ore) => c.cells.some((id) => deposits[id] === ore)));
      assert.ok(!enough || priceStart(board, countries, (id) => id in deposits, voyages).spread > 0.1, `номер ${n} раньше ${seed}`);
    }
  }
});

test('Ь25: не вышел мир — берётся следующий, и отчёт называет его номер', () => {
  assert.ok(worlds.length >= 80, `ровных миров ${worlds.length}: ${refusals.join('; ')}`);
  for (const { report } of worlds.slice(0, 3)) assert.equal(makeWorld(report.world).report.world, report.world);
  // Мир 232 не выходит: страны не помещаются на суше.
  assert.throws(() => tryWorld(232), Refusal);
  const { grid, report } = makeWorld(232);
  assert.ok(report.world > 232 && grid.seed === report.world);
});

test('Ь26: за каждый процент отставания — 5% стартового склада и казны, не больше 50%', () => {
  const price = (total: number) => ({ land: total, sea: 0, rivals: 0, minors: 0, provinces: 0, tribes: 0, total });
  const extra = extraStock({ powers: { top: price(100), near: price(98), far: price(90), lost: price(50) }, spread: 0.5 });
  const half: Bundle = { lumber: 5, castIron: 5, grain: 4, paper: 3, cloth: 2, money: 1250 };
  assert.deepEqual(extra, { near: { lumber: 1, castIron: 1, grain: 1, paper: 1, money: 250 }, far: half, lost: half });
  // Правила выдают прибавку сверх общего склада и набора страны (Ь38).
  for (const { grid, options, seed, report } of worlds) {
    const given = extraStock(report);
    const { state } = createGame(grid, options, seed);
    const dearest = Object.keys(report.powers).reduce((a, b) => (report.powers[b]!.total > report.powers[a]!.total ? b : a));
    assert.ok(!(dearest in given));
    for (const power of options.powers)
      assert.equal((state.modules[STOCK] as StockState)[power]!.money, START_STOCK.money! + (KITS[power]!.goods.money ?? 0) + (given[power]?.money ?? 0));
  }
});
