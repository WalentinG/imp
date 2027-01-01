// Война, союз, империя: свод «Соперники», Ъ10, Ъ11, Ъ18. У первой державы области 1–3 (столица 3), у второй 4–6, у третьей 7–9.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, type Game, type Order } from '@imp/rules';
import { pairKey } from '@imp/rules/modules/diplomacy';
import { PLAIN, bot } from '../src/index.ts';
import { economy } from '../src/bot/economy.ts';
import { homeOf, minorsOf } from '../src/bot/parts.ts';
import { threatened } from '../src/bot/pledge.ts';
import { MAPS, SIX } from '../tournament/maps.ts';
import { host, patch, troops, withArmy, withScience, withStock } from './state.ts';

const US = 'england';
const FOE = 'france';
const border = MAPS.border(1);
const told = (game: Game, order: string, power = US): unknown[] => bot(game, power).filter((o) => o.order === order).map((o) => o.to);
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const owners = (border.state.modules.politics as { owners: Record<number, string> }).owners;
const allied = (game: Game, ...pairs: [string, string][]): Game => patch(game, 'diplomacy', { alliances: pairs.map(([a, b]) => pairKey(a, b)) });

test('Ъ10: война — только когда сила на его стороне; союзники в счёт', () => {
  const ahead = at(withArmy(border, host(US, 2, 12), troops(FOE, 4, 4), troops('holland', 9, 9)), 30);
  assert.deepEqual(told(ahead, 'war'), [FOE]);
  assert.deepEqual(told(allied(ahead, [FOE, 'holland']), 'war'), [], 'у соседа сильный союзник');
  assert.deepEqual(told(at(withArmy(border, host(US, 2, 12), troops(FOE, 4, 12)), 30), 'war'), [], 'силы равны');
  // Ход решения от номера в списке держав не зависит.
  for (let turn = 30; turn < 36; turn++) assert.deepEqual(told(at(ahead, turn), 'war'), [FOE], `ход ${turn}`);
});

test('Ъ11: союза ищет тот, кому угрожают; угрозы нет — не ищет', () => {
  const calm = at(withArmy(border, ...SIX.map((p, i) => troops(p, 3 * i + 3, 4))), 30);
  for (const p of SIX) assert.deepEqual([threatened(calm, p), told(calm, 'ally', p)], [false, []], p);
  // Голландия сильнее обоих соседей: они ищут союза, она — нет.
  // Войско её стоит не в столице: обоим есть чем по ней ударить (Ъ184).
  const scared = at(withArmy(border, ...SIX.map((p, i) => troops(p, p === 'holland' ? 7 : 3 * i + 3, p === 'holland' ? 9 : 4))), 30);
  assert.deepEqual(SIX.filter((p) => threatened(scared, p)), [FOE, 'portugal']);
  assert.deepEqual([told(scared, 'ally', FOE), told(scared, 'ally', 'portugal'), told(scared, 'ally', 'holland')], [['portugal'], [FOE], []]);
});

test('Ъ18: безнадёжную державу зовут в империю, а она соглашается, только если столицу не удержит', () => {
  // У Англии семь областей и вся сила, у Франции одна столица.
  const land = { ...owners, 4: US, 5: US, 7: US, 8: US };
  const empire = withScience(patch(border, 'politics', { owners: land }), US, 'empireBuilding');
  const strong = withArmy(empire, troops(US, 5, 12, 'musketeers'), troops(FOE, 6, 2), troops('holland', 9, 5));
  assert.deepEqual(told(strong, 'absorb'), [FOE]);
  assert.deepEqual(told(withScience(strong, US, 'nationalism'), 'absorb'), [], 'без науки не зовут');
  assert.deepEqual(told(strong, 'yield', FOE), [], 'ещё не звали');
  const called = patch(strong, 'diplomacy', { unions: [[US, FOE]] });
  assert.deepEqual(told(called, 'yield', FOE), [US]);
  // Полки далеко от столицы: взять её сейчас некому.
  assert.deepEqual(told(withArmy(called, troops(US, 1, 12, 'musketeers'), troops(FOE, 6, 2)), 'yield', FOE), []);
  const both: Order[] = [US, FOE].flatMap((p) => bot(called, p));
  assert.ok(resolveTurn(called, both).events.some((e) => e.type === 'diplomacy/joined'));
});

test('Ъ64: раньше своего срока — война соседу по суше, которого берёт наверняка: малой стране — по расчёту боя, державе — с двойным перевесом', () => {
  const wars = (game: Game, turn: number, since: number, army = 7, power: string = US): unknown[] => bot(at(game, turn), power, { ...PLAIN, since, army }).filter((o) => o.order === 'war').map((o) => o.to);
  const twice = withArmy(border, troops(US, 2, 6, 'musketeers'), troops(US, 2, 2, 'culverin'), troops(FOE, 6, 4));
  assert.deepEqual([wars(twice, 29, 75), wars(twice, 30, 75)], [[], [FOE]], 'с двух пятых срока');
  assert.deepEqual(wars(withArmy(border, troops(US, 2, 6, 'musketeers'), troops(US, 2, 2, 'culverin'), troops(FOE, 6, 5)), 30, 75), [], 'перевес меньше двойного');
  assert.deepEqual(wars(withArmy(border, troops(US, 2, 9, 'musketeers'), troops(US, 2, 3, 'culverin'), troops(FOE, 6, 7)), 75, 75), [FOE], 'в срок хватает перевеса');
  // Малая страна: порога армии нет, но взять область надо суметь.
  const neighbours = MAPS.neighbours(1);
  const [power, minor] = [FOE, 'alba'];
  const all = (count: number): Game => {
    const guards = (neighbours.state.modules.army as { regiments: ReturnType<typeof troops> }).regiments.filter((r) => minorsOf(neighbours).includes(r.owner));
    return withArmy(neighbours, guards, ...SIX.filter((p) => p !== power).map((p) => troops(p, homeOf(neighbours, p), 5)), troops(power, homeOf(neighbours, power), count - Math.floor(count / 2), 'guards'), troops(power, homeOf(neighbours, power), Math.floor(count / 2), 'fieldArtillery')); // без пушек стену не взять (Ч9)
  };
  assert.deepEqual([wars(all(5), 20, 50, 9, power), wars(all(5), 19, 50, 9, power), wars(all(2), 20, 50, 9, power)], [[minor], [], []]);
});

test('Ъ65: малая держава с деньгами не продаёт ткань, чугун и бронзу', () => {
  const offers = (money: number): string[] => Object.keys(economy(withStock(border, US, { money, cloth: 9, castIron: 20, bronze: 9, lumber: 20, paper: 9 }), US, 0, {}).find((o) => o.order === 'trade')!.offers as object);
  const saved = ['cloth', 'castIron', 'bronze'];
  assert.deepEqual(offers(2000).filter((good) => saved.includes(good)), []);
  assert.ok(offers(2000).includes('paper'));
  assert.ok(offers(900).some((good) => saved.includes(good)), 'без денег продаёт');
});
