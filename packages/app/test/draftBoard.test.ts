// Приказ виден сразу: снимок для карты с черновиком. Партия при этом не меняется.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor, type Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { capitalOf, rulerOf } from '@imp/rules/modules/politics';
import { cellInfo, civilians, placeOf } from '../src/cellInfo.ts';
import { drop, put, seenOf } from '../src/draft.ts';
import { draftBoard, draftMarks } from '../src/draftMarks.ts';
import { dropForce, forcesAt, march, marchReach, mission, putForce, type Point } from '../src/forceOrders.ts';
import { begin, endTurn, loadParty, politics, saveParty, type Party } from '../src/party.ts';
import { report } from '../src/turnReport.ts';
import { aimed, targets } from '../src/unitOrders.ts';
import { findWorld } from './world.ts';

const start = (): Party => begin(findWorld(1), 'england');
const unit = (party: Party, kind: string) => civilians(party.game).units.find((u) => u.power === party.me && u.kind === kind)!;
const cellOf = (party: Party, id: number): Point => ({ x: party.game.board.cells[id]!.x, y: party.game.board.cells[id]!.y });
const give = (party: Party, ...orders: Order[]): Party => ({ ...party, draft: orders.reduce(put, party.draft) });
const marksOf = (party: Party) => draftMarks(seenOf(party), party.me, party.draft);
const shown = (party: Party) => draftBoard(viewFor(party.game, party.me), seenOf(party), party.me, marksOf(party));
const mine = (party: Party, kind: string) => shown(party).units.filter((u) => u.owner === party.me && u.kind === kind);
/** Дальняя своя клетка, куда отряд может просто перейти. */
const far = (party: Party, kind: string): Order => {
  const seen = seenOf(party);
  const who = unit(party, kind);
  const free = seen.board.cells.find((c) => c.terrain && !c.terrain.water && rulerOf(politics(party.game), c.province) === party.me && !c.neighbors.includes(who.cell) && !civilians(seen).units.some((u) => u.cell === c.id))!;
  return aimed(who, 'move', free.x, free.y);
};

test('Приказ виден сразу: перемещение — отряд на новой клетке с отметкой, на старой его нет, выбирается на новой', () => {
  const party = start();
  const order = far(party, 'builder');
  const to = { x: Number(order.x), y: Number(order.y) };
  const next = give(party, order);
  assert.deepEqual(mine(next, 'builder'), [{ ...to, owner: 'england', ordered: true, kind: 'builder' }]);
  const info = (at: Point) => cellInfo(next.game, seenOf(next), next.me, at.x, at.y, next.draft).units.map((u) => u.id);
  assert.deepEqual(info(to), [unit(party, 'builder').id]);
  assert.ok(!info(cellOf(party, unit(party, 'builder').cell)).includes(unit(party, 'builder').id));
  assert.equal(next.game, party.game);
  const done = endTurn(next);
  assert.deepEqual(cellOf(done, unit(done, 'builder').cell), to);
  assert.ok(!shown(done).units.some((u) => 'ordered' in u));
});

test('Приказ виден сразу: дорога — все участки черновика, инженер сразу на дальнем конце (Г20а); построится тот же участок, и он там встанет', () => {
  const party = start();
  const engineer = unit(party, 'engineer');
  const at = cellOf(party, engineer.cell);
  const empty = (p: Order) => !civilians(party.game).units.some((u) => u.power === party.me && u.cell === cellAt(party.game.board, Number(p.x), Number(p.y))?.id);
  const road = targets(seenOf(party), engineer).find(empty)!;
  const next = give(party, road);
  assert.deepEqual(shown(next).plans, { roads: [[at.x, at.y, road.x, road.y]], works: [] });
  // На дальнем конце свой отряд — инженер встаёт к нему.
  const busy = targets(seenOf(party), engineer).find((p) => !empty(p));
  if (busy) assert.deepEqual(mine(give(party, busy), 'engineer'), [{ x: busy.x, y: busy.y, owner: 'england', ordered: true, kind: 'engineer' }]);
  assert.deepEqual(mine(next, 'engineer'), [{ x: road.x, y: road.y, owner: 'england', ordered: true, kind: 'engineer' }]);
  // Второй инженер вписан руками: показаны обе дороги.
  const { modules } = party.game.state;
  const second = { ...engineer, id: 'england-engineer-9' };
  const game = { ...party.game, state: { ...party.game.state, modules: { ...modules, civilians: { ...civilians(party.game), units: [...civilians(party.game).units, second] } } } };
  const other = targets(seenOf(party), engineer).find((p) => p.x !== road.x || p.y !== road.y)!;
  assert.equal(shown(give({ ...party, game }, road, { ...other, unit: second.id })).plans.roads.length, 2);
  const built = (p: Party) => viewFor(p.game, p.me).roads.map((r) => [`${r[0]},${r[1]}`, `${r[2]},${r[3]}`].sort().join(' '));
  let done = endTurn(next);
  while (civilians(done.game).works.some((w) => w.unit === engineer.id)) done = endTurn(done);
  assert.ok(built(done).includes([`${at.x},${at.y}`, `${road.x},${road.y}`].sort().join(' ')));
  assert.deepEqual(cellOf(done, unit(done, 'engineer').cell), { x: road.x, y: road.y });
});

test('Приказ виден сразу: стройка на клетке — значок с видом и сроком', () => {
  const party = start();
  const work = targets(seenOf(party), unit(party, 'builder'))[0]!;
  assert.deepEqual(shown(give(party, work)).plans.works, [{ x: work.x, y: work.y, kind: 'level', turns: 2 }]);
});

test('Приказ виден сразу: отмена возвращает отряд назад и убирает дорогу', () => {
  const party = start();
  const engineer = unit(party, 'engineer');
  const ordered = give(party, targets(seenOf(party), engineer)[0]!, far(party, 'builder'));
  const back = { ...ordered, draft: drop(drop(ordered.draft, engineer.id), unit(party, 'builder').id) };
  assert.deepEqual(shown(back), shown(party));
  assert.deepEqual(placeOf(seenOf(back), marksOf(back), engineer), seenOf(back).board.cells[engineer.cell]);
});

test('Приказ виден сразу: после перезагрузки страницы карта та же', () => {
  const party = start();
  const ordered = give(party, targets(seenOf(party), unit(party, 'engineer'))[0]!, far(party, 'builder'));
  assert.deepEqual(shown(loadParty(saveParty(ordered))), shown(ordered));
});

test('Приказ виден сразу: ход отказал — отряд там, где его оставил движок, причина в итоге', () => {
  const party = start();
  const work = targets(seenOf(party), unit(party, 'builder'))[0]!;
  // Второй строитель вписан руками: работать на клетке может один (Г2).
  const second = { ...unit(party, 'builder'), id: 'england-builder-9' };
  const land = civilians(party.game);
  const game = { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, civilians: { ...land, units: [...land.units, second] } } } };
  const done = endTurn(give({ ...party, game }, work, { ...work, unit: second.id }));
  assert.equal(civilians(done.game).units.find((u) => u.id === second.id)!.cell, second.cell);
  assert.ok(report(done).lines.some(({ text }) => /здесь уже работает другой отряд/.test(text)));
});

/** Четыре полка в столице Англии: на старте их нет. */
function army(): Party {
  const party = start();
  const { modules } = party.game.state;
  const province = party.game.board.cells[capitalOf(politics(party.game), party.me)]!.province;
  const own: Regiment[] = [1, 2, 3, 4].map((n) => ({ id: `r${n}`, owner: party.me, kind: 'musketeers', province, losses: 0, points: 0 }));
  return { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...modules, [ARMY]: { regiments: [...(modules[ARMY] as ArmyState).regiments.filter((r) => r.owner !== party.me), ...own] } } } } };
}

test('Приказ виден сразу: полки в походе — на новой клетке, оставшиеся на прежней; отмена возвращает', () => {
  const party = army();
  const seen = seenOf(party);
  const capital = cellOf(party, capitalOf(politics(party.game), party.me));
  const all = (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === party.me);
  const goal = marchReach(seen, party.me, all).open[0]!;
  const order = march(party.me, ['r1', 'r2', 'r3'], cellAt(seen.board, goal.x, goal.y)!.province);
  const next = { ...party, draft: putForce([], order) };
  const armies = shown(next).armies.filter((a) => a.owner === party.me);
  assert.deepEqual(armies.map(({ size, x, y, ...more }) => [x, y, size, 'ordered' in more]).sort(), [[capital.x, capital.y, 1, false], [goal.x, goal.y, 3, true]].sort());
  const at = (p: Point) => forcesAt(seen, party.me, cellAt(seen.board, p.x, p.y)!, next.draft).regiments.map((r) => r.id);
  assert.deepEqual([at(capital), at(goal)], [['r4'], ['r1', 'r2', 'r3']]);
  assert.deepEqual(shown({ ...next, draft: dropForce(next.draft, next.draft[0]!) }), shown(party));
});

test('Приказ виден сразу: корабли в дозоре стоят на месте, но уже с приказом', () => {
  const party = start();
  const before = shown(party).fleets.find((f) => f.owner === party.me)!;
  const ids = (party.game.state.modules.navy as { ships: { id: string; owner: string }[] }).ships.filter((s) => s.owner === party.me).map((s) => s.id);
  const next = { ...party, draft: [mission(party.me, ids, 'anchor')] };
  assert.deepEqual(shown(next).fleets.filter((f) => f.owner === party.me), [{ ...before, ordered: true }]);
});
