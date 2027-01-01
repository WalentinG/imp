// Против лидера: свод «Соперники», Ъ22–Ъ25. На карте border у держав по три области, для победы нужно 10, лидеру — 7.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, type Game } from '@imp/rules';
import { pairKey } from '@imp/rules/modules/diplomacy';
import { bot } from '../src/index.ts';
import { leaderOf } from '../src/bot/leader.ts';
import { MAPS, SIX } from '../tournament/maps.ts';
import { patch, host, troops, withArmy } from './state.ts';

const [WEST, US, LEADER, EAST] = ['england', 'france', 'holland', 'portugal'] as const;
const border = MAPS.border(1);
const owners = (border.state.modules.politics as { owners: Record<number, string> }).owners;
/** Области 1–18 идут по три на державу с запада на восток; столица — третья. Лишние лидер берёт у дальних. */
const held = (...extra: number[]): Game => patch(border, 'politics', { owners: { ...owners, ...Object.fromEntries(extra.map((p) => [p, LEADER])) } });
const seven = held(13, 14, 16, 17);
const told = (game: Game, power: string, order: string): unknown[] => bot(game, power).filter((o) => o.order === order).map((o) => o.to);
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const fighting = (game: Game, ...wars: [string, string][]): Game => patch(game, 'diplomacy', { wars });

test('Ъ22: лидер — у кого областей больше всех и не меньше 7/10 от нужных для победы', () => {
  assert.equal(leaderOf(border), null, 'у всех поровну');
  assert.equal(leaderOf(held(13, 14, 16)), null, 'шесть из десяти');
  assert.equal(leaderOf(seven), LEADER);
  const rest = Object.fromEntries([1, 2, 4, 5].map((p) => [p, EAST]));
  assert.equal(leaderOf(patch(seven, 'politics', { owners: { ...(seven.state.modules.politics as { owners: object }).owners, ...rest } })), null, 'у двоих поровну — лидера нет');
});

test('Ъ23: пока лидер есть, остальные мирятся между собой, а с лидером — нет', () => {
  const army = [troops(WEST, 3, 6), host(US, 6, 12), troops(LEADER, 9, 4)];
  const wars: [string, string][] = [[US, WEST], [US, LEADER]];
  assert.deepEqual(told(fighting(withArmy(border, ...army), ...wars), US, 'peace'), [], 'лидера нет: врагов бить есть чем');
  const led = fighting(withArmy(seven, ...army), ...wars);
  assert.deepEqual([told(led, US, 'peace'), told(led, WEST, 'peace')], [[WEST], [US]]);
  const { events } = resolveTurn(led, [US, WEST].flatMap((p) => bot(led, p)));
  assert.ok(events.some((e) => e.type === 'diplomacy/peace'));
});

test('Ъ23: нападают сначала на лидера, на других держав — нет', () => {
  // Слабее всех Англия: без лидера бьют её.
  const army = [troops(WEST, 3, 1), host(US, 6, 12), troops(LEADER, 9, 4)];
  assert.deepEqual([told(at(withArmy(border, ...army), 30), US, 'war'), told(at(withArmy(seven, ...army), 30), US, 'war')], [[WEST], [LEADER]]);
  // Сам лидер решает как прежде.
  const ahead = [host(LEADER, 8, 14), troops(US, 6, 4), troops(EAST, 12, 2), troops('spain', 15, 6), troops('sweden', 18, 6)];
  assert.deepEqual([told(at(withArmy(seven, ...ahead), 30), LEADER, 'war'), told(at(withArmy(border, ...ahead), 30), LEADER, 'war')], [[EAST], [EAST]]);
});

test('Ъ23: с лидером союзов не заключают', () => {
  // Угроза — Португалия: без лидера Голландия ищет союзника среди тех, кому угрожают.
  const army = SIX.map((p, i) => troops(p, p === EAST ? 10 : 3 * i + 3, p === EAST ? 12 : 4)); // войско Португалии не в столице: обоим есть чем по ней ударить (Ъ184)
  const courts = (game: Game): unknown[] => SIX.flatMap((p) => told(at(withArmy(game, ...army), 30), p, 'ally').flatMap((to) => [p, to]));
  assert.ok(courts(border).includes(LEADER));
  assert.ok(!courts(seven).includes(LEADER));
});

test('Ъ24: и против лидера нужен перевес; союзники лидера в счёт', () => {
  // Больше бить лидера некому: вдвоём и сильнее его шли бы и без перевеса (Ъ133).
  const army = (n: number, east = 3): Game => at(withArmy(seven, host(US, 6, 12), troops(LEADER, 9, n), troops(EAST, 12, east), troops(WEST, 3, 1)), 30);
  assert.deepEqual([told(army(4), US, 'war'), told(army(12), US, 'war')], [[LEADER], []]);
  assert.deepEqual(told(patch(army(4, 9), 'diplomacy', { alliances: [pairKey(LEADER, EAST)] }), US, 'war'), []);
});

test('Ъ25: кто играет за лидера, бот не различает: узнать это ему неоткуда', () => {
  // В партии сказано, чьи области, но не кто за державу играет: ни в настройках, ни в состоянии этого нет.
  assert.doesNotMatch(JSON.stringify([border.state.settings, border.state.modules]), /human|player|"bot"/i);
  assert.equal(bot.length, 2, 'кроме партии, державы и своего характера бот ничего не получает');
});
