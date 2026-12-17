// Ь50–Ь55, Ь21л: Новый Свет — десять племён за океаном.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBoard, seaZones, type CellId } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import { CIVILIANS, hiddenFrom, type CiviliansState } from '@imp/rules/modules/civilians';
import { createGame, viewFor } from '@imp/rules';
import { TRIBES } from '../src/names.ts';
import { priceStart } from '../src/price.ts';
import { shoresOf, stepsTo, voyagesOf } from '../src/sail.ts';
import { apportion } from '../src/shares.ts';
import { WILD, type Wild } from '../src/wild.ts';
import { politicsOf, whole, worlds, type Country, type Made } from './maps.ts';

const code = ({ board }: Made, id: CellId): string => board.cells[id]!.code;
const onShore = ({ board }: Made, id: CellId): boolean => board.cells[id]!.neighbors.some((n) => board.cells[n]!.terrain!.water);
const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;

/** Связные куски клеток. */
function pieces({ board }: Made, cells: readonly CellId[]): Set<CellId>[] {
  const left = new Set(cells);
  const out: Set<CellId>[] = [];
  for (const start of left) {
    const piece = new Set([start]);
    for (const id of piece) for (const n of board.cells[id]!.neighbors) if (left.has(n)) piece.add(n);
    for (const id of piece) left.delete(id);
    out.push(piece);
  }
  return out;
}

test('Ь50: десять племён по пять областей, номера 52–101; четыре острова, два на три племени и два на два; столица на равнине у моря', () => {
  for (const world of worlds) {
    const { board, tribes } = world;
    assert.deepEqual(tribes.map((t) => t.name), Object.keys(TRIBES));
    assert.deepEqual(tribes.map((t) => t.provinces), Array.from({ length: 10 }, (_, i) => Array.from({ length: 5 }, (_, j) => 52 + i * 5 + j)));
    const islands = pieces(world, tribes.flatMap((t) => t.cells));
    assert.deepEqual(islands.map((land) => tribes.filter((t) => land.has(t.capital)).length).sort(), [2, 2, 3, 3], `мир ${world.report.world}`);
    for (const land of islands) {
      const own = tribes.filter((t) => land.has(t.capital));
      assert.ok(Math.abs(land.size - 70 * own.length) <= 7, `остров ${land.size}`);
      // Пролив — не уже трёх клеток моря.
      let near = new Set(land);
      for (let i = 0; i < 3; i++) near = new Set([...near].flatMap((id) => [id, ...board.cells[id]!.neighbors]));
      assert.ok(islands.every((other) => other === land || [...other].every((id) => !near.has(id))));
    }
    for (const tribe of tribes) {
      assert.ok(Math.abs(tribe.cells.length - 70) <= 4 && whole(board, tribe.cells), `${tribe.name}: ${tribe.cells.length}`);
      for (const p of tribe.provinces) {
        const { cells } = board.provinces.get(p)!;
        assert.ok(cells.length >= 8 && whole(board, cells), `${tribe.name}, ${p}: ${cells.length}`);
      }
      assert.equal(board.cells[tribe.capital]!.province, tribe.provinces[0]);
      assert.ok(code(world, tribe.capital) === '.' && onShore(world, tribe.capital));
    }
  }
});

test('Ь51: племена стоят в politics.tribes и в trade.minors со спросом малой страны, без sells', () => {
  for (const world of worlds) {
    const { minors, tribes } = politicsOf(world);
    const trade = (world.options.modules!.trade as { minors: { id: string; buys: object; sells?: object }[] }).minors;
    const usual = trade.find((m) => m.id === Object.keys(minors)[0])!.buys;
    assert.equal(Object.keys(tribes).length, 10);
    for (const id of Object.keys(tribes)) assert.deepEqual(trade.filter((m) => m.id === id), [{ id, buys: usual }]);
  }
});

test('Ь52: от порта державы до ближнего племени не меньше семи зон — трёх ходов каракки, а до дальнего не ближе, чем до самого дальнего берега Старого Света', () => {
  const further: number[] = [];
  for (const world of worlds) {
    const { board, countries, tribes } = world;
    const shores = tribes.map((t) => t.provinces.flatMap((p) => shoresOf(board, p)));
    const old = countries.flatMap((c) => c.provinces).map((p) => shoresOf(board, p)).filter((zones) => zones.length);
    for (const power of countries.filter((c) => c.power)) {
      const ways = shores.map((zones) => stepsTo(board, power, zones));
      const round = Math.max(...old.map((zones) => stepsTo(board, power, zones)));
      assert.ok(Math.ceil(Math.min(...ways) / SHIPS.carrack.speed) >= 3 && Math.min(...ways) >= 7, `мир ${world.report.world}, ${power.name}: ${Math.min(...ways)}`);
      assert.ok(Math.max(...ways) >= round, `мир ${world.report.world}, ${power.name}: ${Math.max(...ways)} против ${round}`);
      further.push(Math.max(...ways) - round);
    }
    // Оба океана чистые, по 24 столбца: суша — только острова племён и Старый Свет.
    assert.ok(board.cells.every((c) => c.terrain!.water || c.x < 46 || (c.x >= 70 && c.x < 116)));
  }
  assert.ok(mean(further) >= 3, `в среднем дальше на ${mean(further)}`);
});

test('Ь52: в Новый Свет плывут и на запад, и на восток: ни одной державе путь по кругу не длиннее, одним ближе запад, другим — восток', () => {
  let [west, east] = [0, 0];
  for (const { grid, board, countries, tribes } of worlds) {
    const powers = countries.filter((c) => c.power);
    const { edgeX: _edge, ...flat } = grid;
    const [round, only] = [board, buildBoard(flat)].map((b) => voyagesOf(b, powers, tribes.map((t) => t.provinces))) as [Map<string, number>, Map<string, number>];
    for (const { name } of powers) {
      assert.ok(round.get(name)! <= only.get(name)!, name);
      round.get(name)! < only.get(name)! ? east++ : west++;
    }
    // Далёких от племён держав больше нет: в среднем по племенам разница — не больше двух ходов каракки.
    const ways = [...round.values()];
    assert.ok(Math.max(...ways) - Math.min(...ways) <= 2 * SHIPS.carrack.speed, `${Math.max(...ways) - Math.min(...ways)}`);
  }
  assert.ok(east > 0);
});

test('Ь53: на старте держава не видит ни суши племён, ни моря у неё', () => {
  for (const { grid, options, seed, board, tribes, land } of worlds) {
    const game = createGame(grid, options, seed);
    const { zoneOf } = seaZones(board);
    for (const power of options.powers) {
      const hidden = hiddenFrom(board, game.state.settings, game.state.modules[CIVILIANS] as CiviliansState, power);
      for (const { cells } of tribes) for (const id of cells) assert.ok(hidden.has(id) && board.cells[id]!.neighbors.every((n) => !zoneOf.has(n) || hidden.has(n)));
      assert.ok(land.every((id) => !hidden.has(id)));
    }
  }
  // То же глазами экрана.
  const [{ grid, options, seed, tribes }] = worlds as [Made];
  const view = viewFor(createGame(grid, options, seed), options.powers[0]!);
  const shut = new Set(view.hidden);
  assert.ok(tribes.every(({ cells, name }) => cells.every((id) => shut.has(`${id % grid.w},${Math.floor(id / grid.w)}`)) && !JSON.stringify(view.owners).includes(name)));
});

test('Ь54: четыре клетки у каждого города — главный товар племени, хотя бы одна на берегу; тростник, табак и меха есть на каждой карте', () => {
  for (const world of worlds) {
    const { board, tribes } = world;
    for (const tribe of tribes) for (const p of tribe.provinces) {
      const { main } = TRIBES[tribe.name as keyof typeof TRIBES];
      const own = new Set(board.provinces.get(p)!.cells);
      const town = board.provinces.get(p)!.town!;
      const far = new Map([[town, 0]]);
      for (const [id, steps] of far) for (const n of board.cells[id]!.neighbors) if (own.has(n) && !far.has(n)) far.set(n, steps + 1);
      const near = [...far.values()].sort((a, b) => a - b)[4]!;
      const crop = [...far].filter(([id, steps]) => steps && steps <= near && code(world, id) === main).map(([id]) => id);
      assert.ok(crop.length >= 4 && (town !== tribe.capital || crop.some((id) => onShore(world, id))), `мир ${world.report.world}, ${tribe.name}: ${crop.length}`);
      assert.ok([...far].every(([id, steps]) => !steps || steps >= near || code(world, id) === main));
    }
    for (const good of 'utn') assert.ok(tribes.some((t) => t.cells.some((id) => code(world, id) === good && onShore(world, id))), good);
    // Тундра — только у самых северных племён.
    assert.deepEqual(tribes.filter((t) => t.cells.some((id) => code(world, id) === 'n')).map((t) => t.name), ['huron', 'sioux']);
  }
});

test('Ь55: прочая земля — по долям таблицы; пряности, горы, холмы и пустыня есть везде, пашни, пастбищ, шерсти и лошадей нет', () => {
  const kinds = Object.keys(WILD) as (keyof typeof WILD)[];
  for (const world of worlds) {
    const counts = new Map<string, number>();
    for (const tribe of world.tribes) for (const id of tribe.cells) counts.set(code(world, id), (counts.get(code(world, id)) ?? 0) + 1);
    for (const tribe of world.tribes) counts.set(TRIBES[tribe.name as keyof typeof TRIBES].main, counts.get(TRIBES[tribe.name as keyof typeof TRIBES].main)! - 20);
    const rest = [...counts].filter(([kind]) => kind !== '.').reduce((sum, [, n]) => sum + n, 0);
    assert.deepEqual(kinds.map((kind) => counts.get(kind)), apportion(kinds.map((kind) => WILD[kind]), rest));
    assert.ok('iMbd'.split('').every((kind) => counts.get(kind)! > 0));
    assert.deepEqual([...counts.keys()].filter((kind) => counts.get(kind) && !(kind in WILD)), ['.'] satisfies Wild[]);
  }
});

test('Ь21л: зона пути дальше среднего — −1, ближе — +1; в среднем по державам 0', () => {
  // Две державы и племя в одном море: a у самого племени, b — за областью c.
  const board = buildBoard({ version: 1, layout: 'staggered', w: 14, h: 3, seed: 1, cells: ['~'.repeat(14), '~.~~.~~.~~.~~~', '~'.repeat(14)], provinces: ['0'.repeat(14), '01002003004000', '0'.repeat(14)] });
  const realm = (name: string, province: number, x: number) => ({ name, power: true, provinces: [province], capital: board.w + x });
  const realms = [realm('a', 2, 4), realm('b', 4, 10)];
  const voyages = voyagesOf(board, realms, [[1]]);
  // a: выйти из порта и зона племени — 2; b: порт, зона области 3, зона a, зона племени — 4.
  assert.deepEqual([...voyages], [['a', 2], ['b', 4]]);
  const { powers } = priceStart(board, realms, undefined, voyages);
  assert.deepEqual([powers.a!.tribes, powers.b!.tribes], [1, -1]);
  assert.equal(powers.a!.total, powers.a!.land + powers.a!.sea + powers.a!.rivals + powers.a!.minors + powers.a!.provinces + 1);
  for (const { report } of worlds) assert.ok(Math.abs(mean(Object.values(report.powers).map((p) => p.tribes))) < 1e-9);
});
