// Бот на острове: у него соседи — по морю. Ровный мир 1, земля Англии — остров, под ней одна она.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, PowerId } from '@imp/rules';
import { FOODS, FORT_WORK } from '@imp/rules/content';
import { tribesOnMap } from '@imp/rules/modules/politics';
import { makeWorld } from '@imp/worlds';
import { bot } from '../src/index.ts';
import { fortGoal } from '../src/bot/forts.ts';
import { freighters } from '../src/bot/haul.ts';
import { homeOf, islander, minorsOf, neighboursOf, powersOf, provincesOf, shipsOf } from '../src/bot/parts.ts';
import { landing } from '../src/bot/sea.ts';
import { reach, shoreOf } from '../src/bot/threat.ts';
import { foodIncome } from '../src/bot/works.ts';
import { seatedAt } from '../tournament/fair/game.ts';
import { SIX } from '../tournament/maps.ts';
import { patch, troops, withArmy, withScience, withStock } from './state.ts';

const ISLE = 'england';
const start = seatedAt(makeWorld(1), SIX);
const minors = minorsOf(start).filter((m) => !tribesOnMap(start.state.settings).includes(m));
const told = (game: Game, power: PowerId, order: string): unknown[] => bot(game, power).filter((o) => o.order === order).map((o) => o.to ?? o.minor);
const at = (power: PowerId, count: number) => troops(power, homeOf(start, power), count);
/** Полки малых стран остаются на месте: меняются только полки держав. */
const garrisons = (start.state.modules.army as { regiments: ReturnType<typeof troops> }).regiments.filter((r) => !powersOf(start).includes(r.owner));
const armed = (...own: ReturnType<typeof troops>[]): Game => withArmy(start, garrisons, ...own);

test('остров: до держав только морем, и такой один', () => {
  assert.deepEqual(SIX.filter((p) => islander(start, p)), [ISLE]);
});

test('остров не дружит со странами, к чьему берегу можно пристать: иначе брать ему некого', () => {
  const rich = SIX.reduce((game, p) => withStock(game, p, { money: 10000 }), start);
  const shores = minors.filter((m) => landing(rich, ISLE, [m], troops(ISLE, homeOf(rich, ISLE), 9)));
  assert.ok(shores.length > 0);
  assert.deepEqual(told(rich, ISLE, 'consulate').filter((m) => shores.includes(m as string)), []);
  assert.ok(SIX.some((p) => p !== ISLE && told(rich, p, 'consulate').length > 0), 'материк с дальними дружит');
});

test('Ъ10: остров с пятью полками идёт на малую страну, а не на державу слабее её', () => {
  const [prey] = told(armed(at(ISLE, 5), at('france', 1)), ISLE, 'war');
  assert.ok(minors.includes(prey as string), String(prey));
  // Война с державой, чью армию десантом не одолеть, этому не мешает.
  const stuck = patch(armed(at(ISLE, 5), at('france', 9)), 'diplomacy', { wars: [[ISLE, 'france']] });
  assert.ok(told(stuck, ISLE, 'war').some((m) => minors.includes(m as string)));
});

test('Ъ10: материк нападает на остров не раньше, чем на соседа: с той же армией', () => {
  // Остров пуст; у прочих держав армии больше, значит, слабее одна Англия.
  const crowd = (n: number): Game => armed(at('france', n), ...SIX.filter((p) => p !== ISLE && p !== 'france').map((p) => at(p, n + 3)));
  assert.equal(told(crowd(5), 'france', 'war').includes(ISLE), false);
});

test('десант не меняет цель, у которой флот уже встал, ради столицы', () => {
  const army = troops(ISLE, homeOf(start, ISLE), 9, 'fieldArtillery');
  const game = armed(army);
  const capitals = minors.map((m) => homeOf(game, m));
  // Область, к которой флот встал, — не столица, а рядом со столицей, которую эти полки тоже берут.
  const plain = minors.map((m) => landing(game, ISLE, [m], army, undefined, (to) => capitals.includes(to))).find((l) => l)!;
  assert.ok(capitals.some((c) => landing(game, ISLE, minors, army, undefined, (to) => to !== c)), 'столицу взять можно');
  const ships = shipsOf(game, ISLE).map((s) => ({ ...s, at: plain.zone, mission: { kind: 'landing', courage: 'normal', to: plain.to } }));
  assert.equal(landing(patch(game, 'navy', { ships }), ISLE, minors, army)!.to, plain.to);
});

test('П9: порты захваченной земли кормят: еда по воде в счёт, трюмы сперва под неё, купцов под груз больше', () => {
  const { owners } = start.state.modules.politics as { owners: Record<number, string> };
  const ports = minors.map((m) => ({ m, cell: start.board.provinces.get(homeOf(start, m))!.town! }));
  const own = patch(start, 'politics', { owners: { ...owners, ...Object.fromEntries(ports.map(({ m }) => [homeOf(start, m), ISLE])) } });
  const linked = patch(own, 'civilians', { ports: ports.map(({ cell }) => cell) });
  assert.equal(foodIncome(patch(own, 'civilians', { ports: [] }), ISLE), foodIncome(start, ISLE), 'без портов чужая земля не кормит');
  assert.ok(foodIncome(linked, ISLE) > foodIncome(start, ISLE));
  assert.ok(freighters(linked, ISLE) > 0 && freighters(start, ISLE) === 0);
  const split = bot(linked, ISLE).find((o) => o.order === 'holds')!.split as Record<string, number>;
  assert.ok(FOODS.some((food) => split[food]! > 0), JSON.stringify(split));
});

test('Ъ14: свой остров укрепляют раньше заморских областей, даже когда форта там нет', () => {
  const { owners } = start.state.modules.politics as { owners: Record<number, string> };
  const abroad = homeOf(start, minors[0]!);
  const forts = (start.state.modules.civilians as { forts: Record<number, number> }).forts;
  const taken = patch(patch(start, 'politics', { owners: { ...owners, [abroad]: ISLE } }), 'civilians', { forts: { ...forts, [start.board.provinces.get(abroad)!.town!]: 0 } });
  assert.deepEqual(fortGoal(withScience(taken, ISLE, 'mineEngineering'), ISLE), FORT_WORK[2]!.cost, 'второй уровень дома');
  assert.deepEqual(fortGoal(taken, ISLE), FORT_WORK[1]!.cost, 'дома всё, что открыто, уже есть: первый уровень за морем');
});

/** Область острова рядом со столицей, к которой можно пристать. */
const beach = provincesOf(start, ISLE).find((p) => neighboursOf(start.board, p).includes(homeOf(start, ISLE)) && shoreOf(start, p) !== null && shoreOf(start, p) !== shoreOf(start, homeOf(start, ISLE)))!;
const hostile = (game: Game): Game => patch(game, 'diplomacy', { wars: [['france', ISLE]] });

test('Ъ68: десант считают по сильнейшим полкам, и остров встречает его в области, у которой встал флот', () => {
  const carracks = [1, 2].map((i) => ({ id: `f-${i}`, owner: 'france', kind: 'carrack', damage: 0, points: 0, at: shoreOf(start, beach), mission: { kind: 'landing', courage: 'normal', to: beach } }));
  const foe = [...troops('france', homeOf(start, 'france'), 4, 'levies'), ...troops('france', homeOf(start, 'france'), 3, 'arquebusiers'), ...troops('france', homeOf(start, 'france'), 3, 'culverin')];
  const game = hostile(patch(armed(at(ISLE, 12), foe), 'navy', { ships: carracks }));
  assert.deepEqual(new Set(reach(game, 'france', beach).map((r) => r.kind)), new Set(['arquebusiers', 'culverin'])); // ополчение без огня остаётся дома
  const sent = bot(game, ISLE).filter((o) => o.order === 'march' && o.to === beach);
  assert.ok(sent.length > 0, 'гарнизон у берега');
});

test('Ъ68: потерянную область острова отбивают раньше прочих, даже когда у врага полков больше', () => {
  const { owners } = start.state.modules.politics as { owners: Record<number, string> };
  const lost = patch(armed(at(ISLE, 9), at('france', 14), troops('france', beach, 1, 'bowmen')), 'politics', { owners: { ...owners, [beach]: 'france' } });
  const hits = bot(hostile(patch(lost, 'navy', { ships: [] })), ISLE).filter((o) => o.order === 'attack').map((o) => o.to);
  assert.equal(hits[0], beach);
});
