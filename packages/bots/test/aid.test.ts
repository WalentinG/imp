// Помощь союзнику: свод «Соперники», Ъ184–Ъ187. Карта border: у держав по три области с запада на восток, столица — третья; islands — каждая на своём острове.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { pairKey } from '@imp/rules/modules/diplomacy';
import { PLAIN, bot } from '../src/index.ts';
import { expedition, harms, reaches } from '../src/bot/aid.ts';
import { answers, pledges } from '../src/bot/pledge.ts';
import { armyOf } from '../src/bot/force.ts';
import { homeOf } from '../src/bot/parts.ts';
import { blockade } from '../src/bot/rear.ts';
import { landing } from '../src/bot/sea.ts';
import { shoreOf } from '../src/bot/threat.ts';
import { MAPS, SIX } from '../tournament/maps.ts';
import { host, patch, troops, withArmy } from './state.ts';

const [WEST, US, FOE, EAST] = ['england', 'france', 'holland', 'portugal'] as const;
const border = MAPS.border(1);
const isles = MAPS.islands(1);
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const diplomacy = (game: Game, part: { wars?: [string, string][]; allies?: [string, string][]; calls?: object[] }): Game =>
  patch(game, 'diplomacy', { ...(part.wars && { wars: part.wars }), ...(part.allies && { alliances: part.allies.map(([a, b]) => pairKey(a, b)) }), ...(part.calls && { calls: part.calls }) });
const told = (orders: readonly Order[], order: string): unknown[] => orders.filter((o) => o.order === order).map((o) => o.to);
const ships = (owner: string, kind: string, n: number, more: object = {}) => Array.from({ length: n }, (_, i) => ({ id: `${owner}-${kind}-${i + 1}`, owner, kind, damage: 0, points: 0, ...more }));

test('Ъ184: в союз зовут того, кто может ударить по общему врагу; не может — союза нет', () => {
  // Голландия сильнее соседей. Войско её у западной границы — оба соседа берут пустую область; в столице, у которой стоит Франция, — та не берёт ничего.
  const scared = (place: number, n = 6): Game => at(withArmy(border, ...SIX.map((p, i) => troops(p, p === FOE ? place : 3 * i + 3, p === FOE ? 9 : n))), 30);
  assert.deepEqual([harms(scared(7), US, FOE), harms(scared(9), US, FOE)], [true, false]);
  assert.deepEqual([told(pledges(scared(7), US), 'ally'), told(pledges(scared(9), US), 'ally')], [[EAST], []]);
  assert.deepEqual(told(pledges(scared(9, 4), US), 'ally'), [EAST], 'пока полков меньше шести, хватает того, что до врага можно дойти');
  assert.ok(reaches(border, US, FOE) && !reaches(border, WEST, FOE), 'через чужую землю не достать');
});

test('Ъ186: на вызов отвечают, когда есть чем ударить; нечем — не отвечают, а заранее из такого союза выходят без штрафа', () => {
  const call = { ally: US, victim: EAST, attacker: FOE };
  const base = (n: number): Game => at(withArmy(border, n < 14 ? troops(US, 6, n, 'levies') : host(US, 6, n), troops(FOE, 9, 7), troops(EAST, 12, 2)), 30);
  const called = (n: number): Game => diplomacy(base(n), { wars: [[FOE, EAST]], allies: [[US, EAST]], calls: [call] });
  assert.deepEqual([answers(called(14), US), answers(called(6), US)], [[FOE], []]);
  assert.ok(told(bot(called(14), US), 'war').includes(FOE));
  // В час вызова выход — тоже отказ (Ы18), поэтому тогда из союза не выходят; до вызова — выходят (Ы15).
  assert.deepEqual(told(pledges(called(6), US), 'leave'), []);
  const calm = (n: number): Game => diplomacy(base(n), { allies: [[US, EAST]] });
  assert.deepEqual([told(pledges(calm(14), US), 'leave'), told(pledges(calm(6), US), 'leave')], [[], [EAST]]);
});

test('Ъ195: помощь морем — только верная высадка: пустая область, к которой враг стянет всё войско, не в счёт', () => {
  const home = homeOf(isles, US);
  const game = (theirs: number): Game => patch(withArmy(isles, host(US, home, 9), troops(FOE, homeOf(isles, FOE), theirs, 'musketeers')), 'navy', { ships: ships(US, 'carrack', 3) });
  assert.ok(landing(game(14), US, [FOE], armyOf(game(14), US)), 'высадиться есть куда');
  assert.deepEqual([harms(game(1), US, FOE), harms(game(14), US, FOE)], [true, false]);
});

test('Ъ185: войско занято у границы, а союзник бьётся за морем — половина полков плывёт к общему врагу, сперва из столицы', () => {
  const home = homeOf(isles, US);
  const game = patch(withArmy(isles, host(US, home, 12), troops(FOE, homeOf(isles, FOE), 1)), 'navy', { ships: ships(US, 'carrack', 3) });
  const sent = expedition(game, US, [FOE], armyOf(game, US), () => false);
  assert.ok(sent.length >= 3 && sent.every((r) => r.province === home), String(sent.length));
  assert.deepEqual(expedition(game, US, [], armyOf(game, US), () => false), []);
  assert.deepEqual(expedition(withArmy(game, host(US, home, 2)), US, [FOE], host(US, home, 2), () => false), [], 'двоих не посылают');
});

test('Ъ185: боевые корабли запирают сперва общего с союзником врага, а запертый порт не бросают', () => {
  const zone = (p: string): number => shoreOf(isles, homeOf(isles, p))!;
  const fleet = (more: object = {}) => ships(US, 'sloop', 2, more);
  const war = (own: object[], allies: [string, string][]): Game => diplomacy(patch(isles, 'navy', { ships: [...own, ...ships(WEST, 'carrack', 2), ...ships(FOE, 'carrack', 2)] }), { wars: [[US, WEST], [US, FOE], [EAST, FOE], ['spain', WEST]], allies });
  const goal = (game: Game): string => JSON.stringify(blockade(game, US, [WEST, FOE], (game.state.modules.navy as { ships: never[] }).ships.filter((s: { owner: string }) => s.owner === US)));
  const both = [war(fleet(), [[US, EAST]]), war(fleet(), [[US, 'spain']])].map(goal);
  assert.notEqual(both[0], both[1], 'цель выбирает союз');
  const port = (isles.state.modules.politics as { capitals: Record<string, number> }).capitals[WEST];
  const held = war(fleet({ at: zone(WEST), mission: { kind: 'blockade', courage: 'normal', port } }), [[US, EAST]]);
  assert.equal(goal(held), '[]', 'стоят, где стояли');
});

test('Ъ187: войну не объявляют, если на следующий ход бить будет нечем: полки встанут в гарнизон', () => {
  const wars = (mine: number, theirs: number): unknown[] => told(bot(at(withArmy(border, host(WEST, 2, mine), troops(US, 6, theirs)), 80), WEST, { ...PLAIN, since: 75 }), 'war');
  assert.deepEqual([wars(12, 7), wars(8, 5)], [[US], []]);
});
