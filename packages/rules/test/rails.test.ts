// Железные дороги: правила Ж1–Ж7 свода «Железные дороги и города», по одному тесту на правило, и партия путейца.
// Карта Португалии: Лиссабон (4,4), Порту (5,1); между ними (4,3) и (5,2).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS } from '../src/content/index.ts';
import { applyChanges, boardChanges, loadGame, resolveTurn, saveGame, validate, viewFor, type Game, type Order } from '../src/index.ts';
import type { Claim } from '../src/modules/stock/api.ts';
import { playScript } from './journal.ts';
import { SCRIPT, TURNS, railGame } from './journalRails.ts';
import { links, type Shipment } from '../src/modules/transport/api.ts';
import { ENGINEER, RAILMAN, at, built, civ, cmd, patch, pol, shelf, solo, tec, turn, unit } from './helpers.ts';

const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
const HIRE: Order = { power: 'portugal', order: 'hire', kind: 'railBuilder' };
const dropped = (events: readonly { type: string; data?: unknown }[]): string[] =>
  events.filter((e) => e.type === 'civilians/orderDropped').map((e) => (e.data as { reason: string }).reason);

type Section = [number, number, number, number];
const ROAD: Section[] = [[4, 4, 4, 3], [4, 3, 5, 2], [5, 2, 5, 1]];
/** Путеец на клетке (x,y), дорога до Порту готова; доски и сталь есть. */
function crew(x: number, y: number, { known = ['earlySteamEngine'], roads = ROAD, start = { lumber: 10, steel: 10 } as object } = {}): Game {
  const game = built(solo({ technology: { known }, stock: { start } }), { roads });
  const state = structuredClone(civ(game));
  state.units = state.units.filter((u) => u.cell !== at(game, x, y));
  state.units.push({ id: RAILMAN, power: 'portugal', kind: 'railBuilder', cell: at(game, x, y), asleep: false });
  return patch(game, 'civilians', state);
}

test('Ж1: путейца покупают после «раннего парового двигателя», за $500 и 3 бумаги', () => {
  assert.equal(reason(solo(), HIRE), 'нужна наука');
  assert.equal(reason(solo({ technology: { known: ['roadConstruction', 'crucibleProcess'] } }), HIRE), 'нужна наука');
  const game = solo({ technology: { known: ['earlySteamEngine'] } });
  const bought = turn(game, [HIRE]);
  assert.equal(unit(bought, RAILMAN)!.kind, 'railBuilder');
  assert.deepEqual([shelf(game).money - shelf(bought).money, shelf(game).paper - shelf(bought).paper], [500, 3]);
  assert.ok(viewFor(bought, 'portugal').units.some((u) => u.kind === 'railBuilder'));
});

test('Ж2: рельсы кладут из своей клетки в соседнюю и только поверх дороги; дорога остаётся', () => {
  const game = crew(4, 3);
  assert.equal(reason(game, cmd('rail', RAILMAN, 5, 3)), 'нет дороги');
  assert.equal(reason(game, cmd('rail', RAILMAN, 5, 1)), 'не соседняя клетка');
  assert.equal(reason(game, cmd('rail', ENGINEER, 4, 3)), 'это делает путеец');
  assert.equal(reason(game, cmd('road', RAILMAN, 5, 3)), 'это делает инженер');
  const result = resolveTurn(game, [cmd('rail', RAILMAN, 5, 2)]);
  assert.deepEqual(civ(result.game).rails, [[at(game, 5, 2), at(game, 4, 3)]]);
  assert.deepEqual(civ(result.game).roads, civ(game).roads);
  assert.deepEqual(result.events.find((e) => e.type === 'civilians/railBuilt')!.data, { power: 'portugal', from: at(game, 4, 3), to: at(game, 5, 2) });
  assert.equal(reason(result.game, cmd('rail', RAILMAN, 4, 3)), 'рельсы уже есть');
  // Чужим может быть любой конец. Столица стоит в другой области: без неё держава пала бы (Э7).
  const owned = (province: number, x: number, y: number): Game => patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, [province]: 'spain' }, capitals: { portugal: at(game, x, y) } });
  assert.equal(reason(owned(2, 4, 4), cmd('rail', RAILMAN, 5, 2)), 'нет посольства');
  assert.equal(reason(owned(1, 5, 1), cmd('rail', RAILMAN, 5, 2)), 'нет посольства');
  assert.equal(reason(crew(1, 4), cmd('rail', RAILMAN, 0, 3)), 'море');
});

test('Ж3: ровную землю открывает ранний паровой двигатель, холмы и болото — поздний, горы — динамит (У26); смотрят обе клетки', () => {
  const EARLY = ['earlySteamEngine'];
  const BOTH = ['earlySteamEngine', 'laterSteamEngine'];
  const lay = (known: string[], [x, y, u, v]: Section): string | null => reason(crew(x, y, { known, roads: [[x, y, u, v]] }), cmd('rail', RAILMAN, u, v));
  // Ровная земля: пашня (4,3), лес (5,2), равнина Порту (5,1), столица (4,4), пастбище (3,4), кустарник (2,4).
  for (const section of [[4, 3, 5, 2], [5, 2, 5, 1], [4, 4, 3, 4], [3, 4, 2, 4]] as Section[]) assert.equal(lay(EARLY, section), null, section.join());
  assert.equal(lay([], [4, 3, 5, 2]), 'нужна наука');
  // Плодородные холмы (4,5), голые холмы (2,5), болото (6,1): закрыт и участок, у которого там только один конец.
  for (const section of [[4, 4, 4, 5], [4, 5, 4, 4], [2, 4, 2, 5], [5, 1, 6, 1]] as Section[])
    assert.deepEqual([lay(EARLY, section), lay(BOTH, section)], ['нужна наука', null], section.join());
  for (const section of [[5, 4, 6, 4], [6, 4, 5, 4]] as Section[]) assert.equal(lay(BOTH, section), 'нужна наука');
});

test('Ж4: участок стоит 1 доску и 1 сталь и готов за 1 ход; на один участок — одна стройка', () => {
  const game = crew(4, 3);
  const laid = turn(game, [cmd('rail', RAILMAN, 5, 2)]);
  assert.deepEqual([shelf(laid).lumber, shelf(laid).steel, civ(laid).rails.length, civ(laid).works.length], [9, 9, 1, 0]);
  for (const start of [{ lumber: 1 }, { steel: 1 }]) assert.equal(reason(crew(4, 3, { start }), cmd('rail', RAILMAN, 5, 2)), 'не хватает материалов');
  // Два путейца навстречу друг другу: остаётся первый приказ, платят за него один раз.
  const second = 'portugal-railBuilder-2';
  const state = structuredClone(civ(game));
  state.units.push({ id: second, power: 'portugal', kind: 'railBuilder', cell: at(game, 5, 2), asleep: false });
  const both = resolveTurn(patch(game, 'civilians', state), [cmd('rail', RAILMAN, 5, 2), cmd('rail', second, 4, 3)]);
  assert.deepEqual(dropped(both.events), ['этот участок уже строят']);
  assert.deepEqual([shelf(both.game).steel, civ(both.game).rails.length], [9, 1]);
});

test('Ж5: закончив участок, путеец переходит на его дальний конец, даже если там свой отряд; дальше — по новому приказу', () => {
  const game = crew(4, 3);
  const laid = turn(game, [cmd('rail', RAILMAN, 5, 2)]);
  assert.equal(unit(laid, RAILMAN)!.cell, at(game, 5, 2));
  assert.equal(civ(turn(laid)).rails.length, 1); // без приказа стоит
  const next = turn(laid, [cmd('rail', RAILMAN, 5, 1)]);
  assert.deepEqual([civ(next).rails.length, unit(next, RAILMAN)!.cell], [2, at(game, 5, 1)]);
  // Инженер в тот же ход встал на дальний конец: путеец приходит к нему.
  const met = turn(game, [cmd('rail', RAILMAN, 5, 2), cmd('move', ENGINEER, 5, 2)]);
  assert.deepEqual([civ(met).rails.length, unit(met, RAILMAN)!.cell], [1, at(game, 5, 2)]);
});

const link = (game: Game, x: number, y: number) => links(game.board, pol(game), civ(game), tec(game), 'portugal').get(at(game, x, y))!;
const shipped = (game: Game): Shipment => resolveTurn(game, []).events.find((e) => e.type === 'transport/shipped')!.data as Shipment;
/** Три лесные клетки у дороги до Порту, из примера раздела 1. */
const forest = (level: number): [number, number, number][] => [[4, 1, level], [4, 2, level], [5, 2, level]];

test('Ж6: клетка рельсов и 6 соседних возят с уровнем 4, если путь до столицы без разрывов, рельсами или дорогой', () => {
  const timber = (land: Parameters<typeof built>[1], known: string[] = []): number =>
    shipped(built(solo({ technology: { known } }), { levels: forest(4), ...land })).byLand.timber ?? 0;
  assert.equal(timber({ roads: ROAD }), 3);
  assert.equal(timber({ roads: ROAD }, ['roadConstruction']), 6);
  assert.equal(timber({ roads: ROAD, rails: ROAD }), 12);
  assert.equal(timber({ roads: ROAD, rails: [[4, 3, 5, 2]] }), 12); // хватает среднего участка
  assert.equal(timber({ roads: ROAD.slice(1), rails: ROAD.slice(1) }), 0); // до столицы не доходит
  const game = built(solo(), { roads: ROAD, rails: [[5, 2, 5, 1]] });
  assert.deepEqual([link(game, 5, 1).land, link(game, 6, 1).land, link(game, 5, 3).land], [4, 4, 4]); // на рельсах и рядом
  assert.equal(link(built(solo(), { roads: ROAD, rails: [[4, 4, 4, 3]] }), 6, 1).land, 1); // рядом только дорога
  // Область на другом конце участка захвачена: рельсов больше нет, остаётся дорога до границы.
  const lost = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 2: 'spain' } });
  assert.deepEqual([link(game, 5, 3).land, link(lost, 5, 3).land], [4, 1]);
});

test('Ж7: рельсы, ведущие в порт, а не в столицу, дают уровень 4 по воде и занимают трюмы', () => {
  // Порт (1,4), дорога (1,4) – (1,5) – (2,5); холмы (3,6) уровня 4 рядом с её концом.
  const roads: Section[] = [[1, 4, 1, 5], [1, 5, 2, 5]];
  const port = (rails: Section[]): Game => built(solo(), { ports: [[1, 4]], roads, rails, levels: [[3, 6, 4]] });
  assert.deepEqual(link(port([]), 3, 6), { land: 0, water: 1 });
  const game = port([roads[1]!]);
  assert.deepEqual(link(game, 3, 6), { land: 0, water: 4 });
  assert.equal(shipped(port([])).byWater.wool, 1);
  assert.equal(shipped(game).byWater.wool, 4);
  assert.equal(shipped(game).holdsUsed, 4 + 2); // и две рыбы порта
});

test('рельсы в снимке: участок и в roads, и в rails, rail в changes идёт сразу после road', () => {
  const game = crew(4, 3);
  const before = viewFor(game, 'portugal');
  const after = viewFor(turn(game, [cmd('rail', RAILMAN, 5, 2)]), 'portugal');
  assert.deepEqual(after.rails, [[5, 2, 4, 3]]);
  assert.deepEqual(after.roads, before.roads);
  assert.deepEqual(boardChanges(before, after)[0], { op: 'rail', x: 5, y: 2, u: 4, v: 3, on: true });
  const all = boardChanges(null, after);
  assert.equal(all.findIndex((c) => c.op === 'rail'), all.map((c) => c.op).lastIndexOf('road') + 1);
  assert.deepEqual(applyChanges(null, all), after);
  assert.deepEqual(applyChanges(after, boardChanges(after, before)), before);
});

test('сохранение версии 1 отклоняется с понятной причиной', () => {
  const old = JSON.stringify({ ...JSON.parse(saveGame(solo())), version: 1 });
  assert.throws(() => loadGame(old), /Сохранение версии 1, а движок читает только версию \d+/);
});

test('партия путейца: Порту даёт 0, 1 и 3 доски за ход на трёх ступенях, склад сходится до единицы', () => {
  let game = railGame();
  let board = viewFor(game, 'portugal');
  const changes = boardChanges(null, board);
  const steps: string[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const before = shelf(game);
    const worked = civ(game).towns.length > 0;
    const step = playScript(game, n, n, SCRIPT);
    game = step.game;
    assert.deepEqual(step.events.filter((e) => /Rejected|Dropped|refused/.test(e.type)), [], `ход ${n}`);

    // Было + привезено − потрачено = стало, по каждому товару.
    const shipment = step.events.find((e) => e.type === 'transport/shipped')!.data as Shipment;
    const spent = step.events.filter((e) => e.type === 'stock/spent').map((e) => (e.data as Claim).cost);
    for (const good of GOODS) {
      const came = (shipment.byLand[good] ?? 0) + (shipment.byWater[good] ?? 0);
      const gone = spent.reduce((sum, cost) => sum + (cost[good] ?? 0), 0);
      assert.equal(shelf(game)[good], before[good] + came - gone, `${good}, ход ${n}`);
    }
    const now = `${shipment.byLand.timber ?? 0} → ${shipment.byLand.lumber ?? 0}`;
    if (worked && steps.at(-1) !== now) steps.push(now);

    const next = viewFor(game, 'portugal');
    changes.push(...boardChanges(board, next));
    board = next;
    assert.deepEqual(applyChanges(null, changes), board, `ход ${n}`);
  }
  assert.deepEqual(steps, ['3 → 0', '6 → 1', '12 → 3']);
  assert.equal(board.rails.length, 3);
  assert.equal(board.towns.find((t) => t.name === 'Oporto')!.upgraded, true);
});

test('партия путейца через сохранение после каждого хода совпадает точь-в-точь', () => {
  const straight = playScript(railGame(), 1, TURNS, SCRIPT);
  let game = railGame();
  const events: unknown[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const step = playScript(loadGame(saveGame(game)), n, n, SCRIPT);
    game = step.game;
    events.push(...step.events);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.deepEqual(events, straight.events);
});
