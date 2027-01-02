// Флот: свод «Соперники», Ъ140–Ъ149. Карта островов: у Англии области 1–3 (столица 3), у Франции 4–6 (столица 6).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { portZone } from '@imp/rules/board';
import { SHIPS, type ShipKind } from '@imp/rules/content';
import { capitalOf } from '@imp/rules/modules/politics';
import { CHARACTERS, PLAIN, bot } from '../src/index.ts';
import { due, fleetSize, fleetTechs, rearm, warship } from '../src/bot/armada.ts';
import { ind, pol, shelf } from '../src/bot/parts.ts';
import { NO_YARD, berth, keel, laidUp, supplied, yardOf } from '../src/bot/shipyard.ts';
import { economy } from '../src/bot/economy.ts';
import { haulFrom, locks } from '../src/bot/rear.ts';
import { squadron } from '../src/bot/squadron.ts';
import { shoreOf } from '../src/bot/threat.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withScience, withStock } from './state.ts';

const [FOE, US] = ['england', 'france'] as const;
const start = MAPS.islands(1);
const calm: Game = { ...start, state: { ...start.state, turn: 30 } };
const war = patch(calm, 'diplomacy', { wars: [[US, FOE]] });
const gate = (game: Game, power: string) => portZone(game.board, capitalOf(pol(game), power))!;
const [OURS, THEIRS] = [gate(calm, US), gate(calm, FOE)];

type Where = { at?: number; damage?: number; mission?: object };
const ship = (owner: string, kind: ShipKind, n: number, { at, damage = 0, mission = { kind: 'patrol', courage: 'normal' } }: Where = {}) => ({ id: `${owner}-${kind}-${n}`, owner, kind, damage, points: 0, ...(at === undefined ? {} : { at, mission }) });
const fleet = (game: Game, ...ships: object[]): Game => patch(game, 'navy', { ships });
/** Столько рабочих, все крестьяне. */
const crew = (game: Game, total: number): Game => patch(game, 'industry', { workers: { ...ind(game).workers, [US]: { ...Object.fromEntries(Object.entries(ind(game).workers[US]!).map(([level, c]) => [level, { ...c, total: 0 }])), peasant: { ...ind(game).workers[US]!.peasant, total } } } });
const merchants = [1, 2].map((n) => ship(US, 'carrack', n));
const moves = (orders: readonly Order[]): unknown[] => orders.filter((o) => o.order === 'sail' || o.order === 'mission').map((o) => [o.order, o.kind ?? (o.to === 'home' ? 'home' : 'sea'), o.ships]);

test('Ъ140: боевых кораблей положено по числу рабочих, морской державе раньше и больше; двух купцов — сперва', () => {
  const size = (n: number, sea: boolean) => fleetSize(crew(calm, n), US, sea);
  assert.deepEqual([4, 5, 8, 12].map((n) => size(n, true)), [0, 1, 2, 3]);
  assert.deepEqual([6, 7, 10, 15, 21].map((n) => size(n, false)), [0, 1, 2, 3, 7]);
  const game = withScience(crew(calm, 8), US, 'navigation');
  assert.equal(due(fleet(game, merchants[0]!), US, PLAIN), null);
  assert.equal(due(fleet(game, ...merchants), US, PLAIN), 'sloop');
});

test('Ъ141: первый корабль — самый дешёвый из открытых, дальше лучший по мощи и улову', () => {
  const at = (sloops: number) => due(fleet(withScience(crew(calm, 12), US, 'navigation', 'convoying'), ...merchants, ...[1, 2].slice(0, sloops).map((n) => ship(US, 'sloop', n))), US, PLAIN);
  assert.deepEqual([at(0), at(1), at(2)], ['sloop', 'galleon', 'galleon']);
  assert.deepEqual([['convoying', 'advancedHullDesign'], ['advancedHullDesign', 'shipOfTheLine']].map((known) => warship(withScience(calm, US, ...known), US)), ['frigate', 'shipOfTheLine']);
});

test('Ъ142: бронзу на корабль держат от полков, медь и олово заказывают в пределах прежних трюмов, под собранный корабль держат место', () => {
  const game = withArmy(fleet(withScience(crew(calm, 8), US, 'navigation'), ...merchants), troops(US, 6, 3));
  const poor = withStock(game, US, { bronze: 1, lumber: 9, copper: 0, tin: 0, money: 2000 });
  assert.deepEqual(keel(poor, US, PLAIN), { bronze: 1, lumber: SHIPS.sloop.cost.lumber });
  assert.equal(berth(poor, US, PLAIN), false);
  assert.deepEqual(keel(withArmy(poor, troops(US, 6, 3, 'bowmen')), US, PLAIN), {}, 'пушек меньше четверти войска — бронза сперва на них');
  assert.equal(berth(withStock(game, US, { ...SHIPS.sloop.cost }), US, PLAIN), true);
  const trade = (bids: object): Order[] => [{ power: US, order: 'trade', bids, offers: {} }];
  // Трюмов у двух каракк шесть: ткани и лесу остаётся то, что не заняли медь и олово.
  assert.deepEqual(supplied(poor, US, PLAIN, trade({ wool: 4, timber: 3 }))[0]!.bids, { wool: 3, copper: 2, tin: 2 });
  assert.deepEqual(supplied(poor, US, PLAIN, trade({}))[0]!.bids, { copper: 2, tin: 2 }, 'хозяйство не заказывает ничего — верфь заказывает сама');
  assert.deepEqual(supplied(withStock(poor, US, { money: 200 }), US, PLAIN, trade({ wool: 4 }))[0]!.bids, { wool: 4 }, 'без денег план прежний');
  const make = (plan: object): Order[] => [{ power: US, order: 'produce', plan }];
  assert.deepEqual(supplied(withStock(poor, US, { copper: 1, tin: 1 }), US, PLAIN, make({ clothWool: 4 }))[0]!.plan, { clothWool: 3, bronze: 1 });
  assert.deepEqual(supplied(poor, US, PLAIN, [{ power: US, order: 'trade', bids: {}, offers: { bronze: 1, cloth: 2 } }])[0]!.offers, { cloth: 2 }, 'бронза корабля не продаётся');
});

test('Ъ143: корабль дома переделывают в лучший открытый вид своего рода', () => {
  const rich = withStock(withScience(calm, US, 'shipOfTheLine', 'navigation'), US, { ...SHIPS.shipOfTheLine.cost, money: 2000 });
  assert.equal(rearm(fleet(rich, ship(US, 'galleon', 1)), US, 1000)?.kind, 'shipOfTheLine');
  assert.equal(rearm(fleet(rich, ship(US, 'galleon', 1, { at: OURS })), US, 1000), null, 'в море не переделывают');
  assert.equal(rearm(fleet(rich, ship(US, 'sloop', 1)), US, 1000), null, 'фрегат не открыт');
  assert.equal(rearm(fleet(withStock(rich, US, { money: 500 }), ship(US, 'galleon', 1)), US, 1000), null);
});

test('Ъ144, Ъ193: заявка флота науке — шлюп, морской державе сразу каперские компании, потом галеон, выросшей — линейный корабль', () => {
  const want = (n: number, ...known: string[]) => fleetTechs(withScience(crew(known.length ? fleet(calm, ship(US, 'sloop', 1)) : calm, n), US, ...known), US, PLAIN).at(-1);
  assert.equal(fleetTechs(withScience(crew(fleet(calm), 5), US, 'navigation'), US, PLAIN).at(-1), undefined, 'каперствовать нечем');
  assert.equal(want(2), undefined);
  const letters = ['navigation', 'privateeringCompanies'];
  assert.deepEqual([want(4), want(5, 'navigation'), want(12, ...letters), want(16, 'convoying', ...letters)], ['navigation', 'privateeringCompanies', 'convoying', 'shipOfTheLine']);
});

test('Ъ145: боевые корабли идут к берегу врага с десантом и держат ту же высадку', () => {
  const shore = shoreOf(calm, 1)!;
  const army = withArmy(war, troops(US, 6, 9, 'culverin'));
  const orders = bot(fleet(army, ship(US, 'carrack', 1, { at: shore }), ship(US, 'carrack', 2, { at: shore }), ship(US, 'frigate', 1, { at: shore })), US, PLAIN);
  const landing = orders.find((o) => o.order === 'mission' && o.kind === 'landing');
  assert.ok((landing?.ships as string[]).includes(`${US}-frigate-1`));
});

test('Ъ146: врага у своих берегов бьют, когда флот в полтора раза мощнее', () => {
  const at = (...ours: object[]) => { const game = fleet(war, ship(FOE, 'sloop', 1, { at: OURS }), ship(FOE, 'shipOfTheLine', 1), ...ours); return moves(squadron(game, US, [FOE], ours as never)); };
  assert.deepEqual(at(ship(US, 'galleon', 1)), [['sail', 'sea', [`${US}-galleon-1`]]]);
  assert.deepEqual(at(ship(US, 'galleon', 1, { at: OURS, mission: { kind: 'anchor', courage: 'normal' } })), [['mission', 'patrol', [`${US}-galleon-1`]]]);
  assert.deepEqual(at(ship(US, 'sloop', 1)), [], 'равный дома боя не ищет');
});

test('Ъ147: у берегов чисто — запирают столицу врага, который не меньше тебя; слабого не душат', () => {
  const ours = [1, 2].map((n) => ship(US, 'galleon', n, { at: THEIRS, mission: { kind: 'anchor', courage: 'normal' } }));
  const ids = ours.map((s) => s.id);
  const prey = [1, 2].map((n) => ship(FOE, 'carrack', n)); // есть что ловить (Ъ188)
  assert.deepEqual(moves(squadron(fleet(war, ...ours, ...prey), US, [FOE], ours as never)), [['mission', 'blockade', ids]]);
  const bigger = patch(fleet(war, ...ours, ...prey), 'politics', { owners: { ...pol(war).owners, 10: US } });
  assert.deepEqual(moves(squadron(bigger, US, [FOE], ours as never)), [['sail', 'home', ids]]);
});

test('Ъ148: побитый корабль идёт домой и стоит, пока не починится; к сильному флоту не выходят', () => {
  const hurt = ship(US, 'galleon', 1, { at: OURS, damage: 60 });
  assert.deepEqual(moves(squadron(fleet(war, hurt), US, [FOE], [hurt] as never)), [['sail', 'home', [hurt.id]]]);
  const mending = ship(US, 'galleon', 1, { damage: 30 });
  assert.deepEqual(squadron(fleet(war, mending), US, [FOE], [mending] as never), []);
  const [weak, strong] = [ship(US, 'sloop', 1, { at: OURS }), ship(FOE, 'shipOfTheLine', 1, { at: OURS })];
  assert.deepEqual(moves(squadron(fleet(war, weak, strong), US, [FOE], [weak] as never)), [['sail', 'home', [weak.id]]]);
});

test('Ъ149: в мире флот дома, а к чужому флоту у своих берегов выходит, если не слабее', () => {
  const ours = ship(US, 'galleon', 1);
  assert.deepEqual(squadron(fleet(calm, ours), US, [], [ours] as never), []);
  const near = (kind: ShipKind) => moves(squadron(fleet(calm, ours, ship(FOE, kind, 1, { at: OURS })), US, [], [ours] as never));
  assert.deepEqual([near('sloop'), near('shipOfTheLine')], [[['sail', 'sea', [ours.id]]], []]);
});

test('Ъ188: груза у порта ловят тем больше, чем он полнее и чем слабее охрана; пустой порт не запирают', () => {
  const sloops = [1, 2].map((n) => ship(US, 'sloop', n));
  const port = (n: number): Game => fleet(war, ...sloops, ...Array.from({ length: n }, (_, i) => ship(FOE, 'carrack', i)));
  assert.deepEqual([0, 1, 2, 4].map((n) => haulFrom(port(n), FOE, sloops as never)), [0, 2, 4, 6]);
  assert.deepEqual([locks(port(2), US, FOE), locks(port(0), US, FOE)], [true, false]);
});

test('Ъ191: порт запирает стая не слабее всех, кто его держит, — купцов тоже; меньше чем вдвоём не идут', () => {
  const go = (ours: number, theirs: number): boolean => {
    const sloops = Array.from({ length: ours }, (_, i) => ship(US, 'sloop', i));
    return squadron(fleet(war, ...sloops, ...Array.from({ length: theirs }, (_, i) => ship(FOE, 'carrack', i))), US, [FOE], sloops as never).some((o) => o.order === 'sail');
  };
  assert.deepEqual([go(1, 1), go(2, 1), go(2, 3), go(3, 3)], [false, true, false, true]);
});

test('Ъ192: кто запер порт, тот стоит: его не зовут ни на врага у своих берегов, ни в охрану десанта, и пустого порта он не бросает', () => {
  const port = capitalOf(pol(war), FOE);
  const held = [1, 2, 3].map((n) => ship(US, 'sloop', n, { at: THEIRS, mission: { kind: 'blockade', courage: 'normal', port } }));
  const game = fleet(war, ...held, ship(FOE, 'sloop', 1, { at: OURS }), ship(FOE, 'carrack', 1));
  assert.deepEqual(moves(squadron(game, US, [FOE], held as never)), []);
  assert.deepEqual(moves(squadron(fleet(war, ...held), US, [FOE], held as never)), [], 'уйдут — и враг наберёт новых купцов');
  const shore = shoreOf(calm, 1)!;
  const carracks = [1, 2].map((n) => ship(US, 'carrack', n, { at: shore }));
  const orders = bot(fleet(withArmy(war, troops(US, 6, 9, 'culverin')), ...carracks, ...held, ship(FOE, 'carrack', 1)), US, PLAIN);
  assert.ok(!orders.some((o) => (o.order === 'sail' || o.order === 'mission') && (o.ships as string[]).some((id) => id.includes('sloop'))), JSON.stringify(moves(orders)));
});

test('Ъ189: любитель флота откладывает на корабль раньше полка и стройки: бронзу — сразу, доски — когда бронза есть; медь и олово покупает первыми', () => {
  const { england, sweden } = CHARACTERS;
  const game = withArmy(fleet(withScience(crew(war, 8), US, 'navigation'), ...merchants), troops(US, 6, 3));
  const poor = withStock(game, US, { bronze: 2, lumber: 9, cloth: 4, castIron: 0, copper: 0, tin: 0, money: 1500 });
  assert.deepEqual(yardOf(poor, US, sweden), NO_YARD);
  const yard = yardOf(poor, US, england);
  assert.deepEqual(yard.hull, SHIPS.sloop.cost);
  const left = (g: Game) => { const { bronze, lumber } = shelf(laidUp(g, US, yard.hull), US); return [bronze, lumber]; };
  assert.deepEqual([left(poor), left(withStock(poor, US, { bronze: 3 }))], [[0, 9], [0, 4]]);
  const { bids, offers } = economy(poor, US, 0, yard.hull, 0, yard).find((o) => o.order === 'trade') as unknown as { bids: object; offers: object };
  assert.deepEqual(Object.keys(bids).slice(0, 2).sort(), ['copper', 'tin']);
  assert.ok(!('bronze' in offers));
  const ready = withStock(poor, US, { bronze: 3, grain: 400 });
  assert.ok(bot(ready, US, england).some((o) => o.order === 'build' && o.kind === 'sloop'));
  // Пара шлюпов, потом корабль крепче.
  const next = (n: number) => due(fleet(withScience(crew(calm, 18), US, 'navigation', 'convoying'), ...merchants, ...[1, 2].slice(0, n).map((i) => ship(US, 'sloop', i))), US, england);
  assert.deepEqual([0, 1, 2].map(next), ['sloop', 'sloop', 'galleon']);
});

test('Ъ189: у любителя флота первый корабль с шести рабочих, дальше — по одному на шесть', () => {
  assert.deepEqual([5, 6, 12, 18].map((n) => fleetSize(crew(calm, n), US, true, 'naval')), [0, 1, 2, 3]);
});

test('Ъ190: сухопутной державе первый боевой корабль нужен с четырнадцати рабочих, дальше — по одному на десять', () => {
  assert.deepEqual([13, 14, 19, 21].map((n) => fleetSize(crew(calm, n), US, false, 'shy')), [0, 1, 1, 7]);
});
