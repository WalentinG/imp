// Гарнизоны, берег, форты: свод «Соперники», Ъ9, Ъ12–Ъ14. Карты турнира: у первой державы области 1–3 (столица 3), у второй 4–6.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { pairKey } from '@imp/rules/modules/diplomacy';
import { bot } from '../src/index.ts';
import { byWorth, garrison } from '../src/bot/garrison.ts';
import { reach, strengthOf } from '../src/bot/threat.ts';
import { wins } from '../src/bot/force.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withScience, withStock } from './state.ts';

const US = 'england';
const FOE = 'france';
const border = MAPS.border(1);
const islands = MAPS.islands(1);
const war = (game: Game): Game => patch(game, 'diplomacy', { wars: [[FOE, US]] });
const at = (orders: readonly Order[], to: number): string[] => orders.filter((o) => o.order === 'march' && o.to === to).flatMap((o) => o.regiments as string[]);

test('Ъ9: сила державы — её неразбитые полки и полки её союзников', () => {
  const game = withArmy(border, troops(FOE, 6, 3), troops('spain', 15, 2), [{ ...troops(FOE, 5, 1)[0]!, losses: 99 }]);
  assert.equal(strengthOf(game, FOE), 3);
  assert.equal(strengthOf(patch(game, 'diplomacy', { alliances: [pairKey(FOE, 'spain')] }), FOE), 5);
});

test('Ъ12: гарнизон — и от соседа без войны, и от десанта; кого не достают, того не стерегут', () => {
  // Область 2 граничит с областью 6: сосед в ней грозит, хотя войны нет.
  const near = withArmy(border, troops(US, 3, 5), troops(FOE, 6, 6));
  const held = at(bot(near, US), 2);
  assert.ok(held.length > 0);
  assert.ok(!wins(near, troops(FOE, 6, 6), troops(US, 3, 5).filter((r) => held.includes(r.id)), 2));
  assert.deepEqual(at(bot(withArmy(border, troops(US, 3, 5), troops(FOE, 4, 6)), US), 2), []);
  // На островах — корабли, которые держат высадку: возьмут на борт не больше полков, чем трюмов.
  const raid = patch(withArmy(islands, troops(US, 3, 5), troops(FOE, 6, 8)), 'navy', { ships: [{ id: 'f-galleon-1', owner: FOE, kind: 'galleon', damage: 0, points: 0, at: 1, mission: { kind: 'landing', courage: 'normal', to: 1 } }] });
  assert.equal(reach(raid, FOE, 1).length, 6);
  assert.equal(reach(withArmy(islands, troops(FOE, 6, 6)), FOE, 1).length, 0);
  const posted = bot(war(raid), US).filter((o) => o.order === 'march').flatMap((o) => o.regiments as string[]);
  assert.ok(posted.length > 0);
});

test('Ъ12: столицу не бросают ради удара', () => {
  // Враг стоит в захваченной области 2, рядом со столицей.
  const game = war(patch(withArmy(border, troops(US, 1, 5), troops(FOE, 2, 6)), 'politics', { owners: { ...(border.state.modules.politics as { owners: object }).owners, 2: FOE } }));
  const stay = at(bot(game, US), 3).length;
  assert.ok(stay > 0);
  assert.ok(!wins(game, troops(FOE, 2, 6), troops(US, 1, 5).slice(0, stay), 3));
});

test('Ъ13: полков мало — сначала столица, потом области по числу городов и клеток с рудой', () => {
  const rich = patch(border, 'civilians', { surveys: { [US]: { 6: 'tin', 213: null } } });
  assert.deepEqual(byWorth(border, US), [3, 1, 2]);
  const ore = border.board.cells.find((c) => c.province === 2 && c.terrain?.needsSurvey)!;
  assert.deepEqual(byWorth(patch(rich, 'civilians', { surveys: { [US]: { [ore.id]: 'iron' } } }), US), [3, 2, 1]);
  // Враг в области 2 достаёт и до столицы: единственный гарнизон — её.
  const game = patch(withArmy(border, troops(US, 1, 4), troops(FOE, 2, 6)), 'politics', { owners: { ...(border.state.modules.politics as { owners: object }).owners, 2: FOE } });
  const posts = garrison(game, US, [FOE], troops(US, 1, 4), byWorth(game, US));
  assert.equal([...posts.keys()][0], 3);
});

test('Ъ14: форт 1 — в каждой области с городом, форт 2 — на границе и у берега, когда хватает бронзы', () => {
  const towns = border.board.towns.filter((t) => t.province <= 3);
  const town = (province: number): number => towns.find((t) => t.province === province)!.cell;
  const forts = (border.state.modules.civilians as { forts: Record<number, number> }).forts;
  // Ъ57: форты — когда держава уже не мала.
  const { workers } = border.state.modules.industry as { workers: Record<string, { peasant: object }> };
  const grown = patch(border, 'industry', { workers: { ...workers, [US]: { ...workers[US], peasant: { total: 9, sick: 0 } } } });
  const rich = withStock(grown, US, { lumber: 20, castIron: 0, bronze: 10 }); // две бронзы — на полк
  const young = withScience(withStock(border, US, { lumber: 20, castIron: 0, bronze: 8 }), US, 'mineEngineering');
  const engineer = (game: Game): Order | undefined => bot(game, US).find((o) => o.unit === `${US}-engineer-1`);
  const spot = (cell: number): object => ({ x: border.board.cells[cell]!.x, y: border.board.cells[cell]!.y });
  // Разбитый форт области 2 — раньше второго уровня у столицы.
  const { [town(2)]: _, ...broken } = forts;
  const move = engineer(withScience(patch(rich, 'civilians', { forts: broken }), US, 'mineEngineering'));
  assert.deepEqual({ order: move?.order, x: move?.x, y: move?.y }, { order: 'move', ...spot(town(2)) });
  // Все форты целы: второй уровень, начиная со столицы; инженер уже в ней.
  assert.equal(engineer(withScience(rich, US, 'mineEngineering'))?.order, 'fort');
  assert.notEqual(engineer(young)?.order, 'fort', 'мала');
  assert.notEqual(engineer(rich)?.order, 'fort', 'без науки');
  assert.notEqual(engineer(withStock(withScience(rich, US, 'mineEngineering'), US, { bronze: 3 }))?.order, 'fort', 'без бронзы');
});

test('Ъ67: малый остров укрепляет столицу, не дожидаясь роста; остальные форты и материк ждут', () => {
  const ready = (map: Game): Game => withScience(withStock(map, US, { lumber: 20, castIron: 0, bronze: 10 }), US, 'mineEngineering');
  const engineer = (game: Game): Order | undefined => bot(game, US).find((o) => o.unit === `${US}-engineer-1`);
  assert.equal(engineer(ready(islands))?.order, 'fort');
  assert.notEqual(engineer(ready(border))?.order, 'fort', 'материк');
  // Столица готова, у прочих областей фортов нет: малый остров их ещё не строит.
  const capital = islands.board.provinces.get(3)!.town!;
  assert.notEqual(engineer(patch(ready(islands), 'civilians', { forts: { [capital]: 2 } }))?.order, 'fort');
});
