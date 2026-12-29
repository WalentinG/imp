// Открытие Нового Света и старатель за границей: правила Й5–Й11, Й27 и Й28 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seaZones } from '../src/board/index.ts';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { hiddenFrom } from '../src/modules/civilians/api.ts';
import { BUILDER, ENGINEER, EXPLORER, at, civ, cmd, patch, pol, turn, unit } from './helpers.ts';
import { afloat, sail } from './fleets.ts';
import { said } from './lands.ts';
import { charted, stand, tribes } from './tribes.ts';

const P1 = 'portugal-carrack-1';
const SCOUT = 'spain-explorer-1';
/** Зоны карты: 4 — южный берег ацтеков, 2 — море между племенами, 7 — дома. */
const [BETWEEN, SHORE, HOME] = [2, 4, 7];
const hidden = (game: Game, power = 'portugal'): ReadonlySet<number> => hiddenFrom(game.board, game.state.settings, civ(game), power);
const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};

test('Й5: в начале скрыты вся суша Нового Света и море у его берегов', () => {
  const game = tribes();
  const { zoneOf } = seaZones(game.board);
  const want = game.board.cells.filter((c) => [6, 7, 8].includes(c.province) || [1, 2, 3, 4].includes(zoneOf.get(c.id) ?? 0)).map((c) => c.id);
  for (const power of ['portugal', 'spain']) assert.deepEqual([...hidden(game, power)], want);
  assert.ok(![[0, 7], [2, 9], [13, 9], [4, 7]].some(([x, y]) => want.includes(at(game, x!, y!))));
});

test('Й6: держава открывает для себя, и открытое не закрывается', () => {
  const all = hidden(tribes()).size;
  let game = turn(tribes(), [sail(tribes(), [P1], SHORE, 'portugal')]);
  const seen = hidden(game).size;
  assert.ok(seen < all);
  assert.equal(hidden(game, 'spain').size, all);
  game = turn(turn(game, [sail(game, [P1], 'home', 'portugal')]));
  assert.equal(hidden(game).size, seen);
});

test('Й7: корабль, закончивший ход в зоне у Нового Света, открывает её, соседние зоны и сушу рядом с ними; задание неважно', () => {
  const start = tribes();
  assert.equal(reason(start, sail(start, [P1], SHORE, 'portugal')), null); // плыть в скрытую зону можно
  const { game, events } = resolveTurn(start, [sail(start, [P1], SHORE, 'portugal')]);
  const { cells, zoneOf, near } = seaZones(start.board);
  const dark = hiddenFrom(start.board, start.state.settings, civ(start), 'portugal');
  const zone = [SHORE, ...near[SHORE - 1]!].flatMap((z) => cells[z - 1]!).filter((id) => dark.has(id));
  const coast = zone.flatMap((id) => start.board.cells[id]!.neighbors).filter((id) => !zoneOf.has(id) && [6, 7, 8].includes(start.board.cells[id]!.province));
  const want = [...new Set([...zone, ...coast])].sort((a, b) => a - b);
  assert.deepEqual(said(events, 'civilians/discovered'), [{ power: 'portugal', cells: want }]);
  assert.deepEqual(civ(game).seen, { portugal: want, spain: [] });
  // Подошёл к тёмной зоне — она открыта, входить не нужно; с другим заданием — то же, что на стоянке.
  assert.equal(near[HOME - 1]!.includes(SHORE), true);
  assert.ok(cells[SHORE - 1]!.every((id) => civ(turn(afloat(start, { [P1]: HOME }))).seen.portugal!.includes(id)));
  const patrol = afloat(start, { [P1]: { at: SHORE, mission: { kind: 'patrol', courage: 'normal' } } });
  assert.deepEqual(civ(turn(patrol)).seen.portugal, want);
});

test('Й8: старатель, закончивший ход в Новом Свете, открывает шесть соседних клеток', () => {
  const start = patch(tribes(), 'civilians', { ...civ(tribes()), seen: { portugal: [at(tribes(), 4, 3)], spain: [] } });
  const { game, events } = resolveTurn(start, [cmd('move', EXPLORER, 4, 3)]);
  const around = start.board.cells[at(start, 4, 3)]!.neighbors;
  assert.equal(around.length, 6);
  assert.deepEqual(said(events, 'civilians/discovered'), [{ power: 'portugal', cells: [...around].sort((a, b) => a - b) }]);
  // Стоит дальше — нового нет; дома и в Альбе не открывает ничего.
  assert.deepEqual(said(resolveTurn(game, []).events, 'civilians/discovered'), []);
  assert.deepEqual(said(resolveTurn(start, [cmd('move', EXPLORER, 12, 8)]).events, 'civilians/discovered'), []);
});

test('Й9: в Новом Свете старатель в тот же ход разведывает свою клетку, приказа не нужно', () => {
  let game = charted();
  const [hill, desert] = [at(game, 6, 3), at(game, 7, 3)];
  game = patch(game, 'civilians', { ...civ(game), deposits: { [hill]: 'silver' } });
  const first = resolveTurn(game, [cmd('move', EXPLORER, 6, 3)]);
  assert.deepEqual(said(first.events, 'civilians/surveyed'), [{ power: 'portugal', cell: hill, found: 'silver' }]);
  const second = resolveTurn(first.game, [cmd('move', EXPLORER, 7, 3)]);
  assert.deepEqual(civ(second.game).surveys, { portugal: { [hill]: 'silver', [desert]: null }, spain: {} });
  assert.deepEqual(said(resolveTurn(second.game, []).events, 'civilians/surveyed'), []);
  // Не клетка руды — разведывать нечего; в Старом Свете нужен приказ (Г30).
  assert.deepEqual(said(resolveTurn(game, [cmd('move', EXPLORER, 1, 3)]).events, 'civilians/surveyed'), []);
  assert.deepEqual(said(resolveTurn(game, [cmd('move', EXPLORER, 2, 10)]).events, 'civilians/surveyed'), []);
});

test('Й10: старатель ходит по малым странам, племенам и ничьим областям без посольства; в державу нельзя, другим отрядам нужно посольство (Й25)', () => {
  const game = charted();
  const go = (id: string, x: number, y: number, g = game) => reason(g, cmd('move', id, x, y));
  assert.deepEqual([go(EXPLORER, 13, 9), go(EXPLORER, 4, 4), go(EXPLORER, 12, 3)], [null, null, null]);
  assert.equal(go(EXPLORER, 7, 8), 'чужая клетка'); // Испания
  const { 4: _, ...owners } = pol(game).owners;
  assert.equal(go(EXPLORER, 7, 11, patch(game, 'politics', { ...pol(game), owners })), null);
  for (const id of [BUILDER, ENGINEER]) assert.deepEqual([go(id, 13, 9), go(id, 4, 4)], ['нет посольства', 'нет посольства']);
  // На чужой земле он остаётся, и руду Альбы разведывает приказом.
  const there = turn(turn(game, [cmd('move', EXPLORER, 14, 10)]));
  assert.equal(unit(there, EXPLORER)!.cell, at(game, 14, 10));
  assert.deepEqual(Object.keys(civ(turn(there, [cmd('prospect', EXPLORER)])).surveys.portugal!), [`${at(game, 14, 10)}`]);
});

test('Й11: на скрытую клетку отряд не послать; через море он переходит за ход и без корабля', () => {
  const start = tribes();
  const closed = (x: number, y: number, g = start) => reason(g, cmd('move', EXPLORER, x, y));
  assert.deepEqual([closed(4, 4), closed(4, 5)], ['земля не открыта', 'земля не открыта']); // и что там море, не сказано
  assert.equal(closed(4, 7), 'море');
  const next = turn(start, [sail(start, [P1], SHORE, 'portugal')]);
  assert.equal(closed(4, 4, next), null);
  assert.equal(closed(4, 1, next), 'земля не открыта');
  assert.equal(closed(4, 5, next), 'море');
  // Открытое в этот ход доступно со следующего.
  const both = resolveTurn(start, [sail(start, [P1], SHORE, 'portugal'), cmd('move', EXPLORER, 4, 4)]);
  assert.deepEqual(said(both.events, 'engine/orderRejected').map((d) => d.reason), ['земля не открыта']);
  const home = turn(next, [sail(next, [P1], 'home', 'portugal')]);
  assert.equal(unit(turn(home, [cmd('move', EXPLORER, 4, 4)]), EXPLORER)!.cell, at(start, 4, 4));
});

test('Й27: на клетке стоят отряды разных держав и свои вместе', () => {
  const game = charted();
  const meet = resolveTurn(game, [cmd('move', EXPLORER, 4, 4), { ...cmd('move', SCOUT, 4, 4), power: 'spain' }]);
  assert.deepEqual(said(meet.events, 'civilians/orderDropped'), []);
  assert.deepEqual([EXPLORER, SCOUT].map((id) => unit(meet.game, id)!.cell), [at(game, 4, 4), at(game, 4, 4)]);
  // И второй старатель своей державы встанет туда же.
  const second = { id: 'portugal-explorer-2', power: 'portugal', kind: 'explorer', cell: at(game, 1, 8), asleep: false };
  const more = patch(meet.game, 'civilians', { ...civ(meet.game), units: [...civ(meet.game).units, second] });
  assert.equal(reason(more, cmd('move', second.id, 4, 4)), null);
});

test('Й28: нельзя больше стоять — старатель возвращается в столицу; на земле, которую захватил враг, гибнет', () => {
  const game = stand(charted(), { [EXPLORER]: [13, 10] });
  const joins = { power: 'spain', order: 'join', minor: 'alba' };
  const dip = game.state.modules.diplomacy as any;
  const ready = patch(game, 'diplomacy', { ...dip, relations: { ...dip.relations, spain: { ...dip.relations.spain, alba: 100 } }, missions: { ...dip.missions, spain: { alba: 'embassy' } } });
  const peace = resolveTurn(ready, [joins]);
  assert.equal(pol(peace.game).owners[5], 'spain');
  const back = said(peace.events, 'civilians/returned');
  assert.equal(back.length, 1);
  assert.deepEqual(back, [{ power: 'portugal', unit: EXPLORER, cell: unit(peace.game, EXPLORER)!.cell }]);
  assert.equal(back[0]!.cell, pol(game).capitals.portugal); // и если там уже стоят свои (Г2)
  // Та же область взята силой: в мире с захватчиком — домой, в войне — гибель.
  const grabbed = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 5: 'spain' } });
  assert.equal(unit(resolveTurn(grabbed, []).game, EXPLORER)!.cell, pol(game).capitals.portugal);
  const taken = resolveTurn(patch(grabbed, 'diplomacy', { ...dip, wars: [['portugal', 'spain']] }), []);
  assert.deepEqual([unit(taken.game, EXPLORER), said(taken.events, 'civilians/died').length], [undefined, 1]);
  // Область стала ничьей — старатель остаётся.
  const { 5: _, ...owners } = pol(game).owners;
  assert.ok(unit(resolveTurn(patch(game, 'politics', { ...pol(game), owners }), []).game, EXPLORER)!.cell === at(game, 13, 10));
});
