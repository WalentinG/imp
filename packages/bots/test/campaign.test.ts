// «Война до конца»: свод «Соперники», Ъ101–Ъ109. Карта border: у держав по три области с фортом 1; у нас 4–6 (столица 6), у врага 7–9 (столица 9); 5 граничит с 9, 7 — с 8 и 9.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import type { ShipKind } from '@imp/rules/content';
import { capitalOf } from '@imp/rules/modules/politics';
import { PLAIN, bot } from '../src/index.ts';
import { campaign, muster } from '../src/bot/campaign.ts';
import { council } from '../src/bot/council.ts';
import { armyOf } from '../src/bot/force.ts';
import { fortify } from '../src/bot/forts.ts';
import { pol } from '../src/bot/parts.ts';
import { pointless } from '../src/bot/peace.ts';
import { besiegers } from '../src/bot/siege.ts';
import { shoreOf } from '../src/bot/threat.ts';
import { warChest } from '../src/bot/war.ts';
import { MAPS } from '../tournament/maps.ts';
import { host, patch, troops, withArmy, withStock } from './state.ts';

const [WEST, US, FOE] = ['england', 'france', 'holland'] as const;
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const border = withStock(at(MAPS.border(1), 30), US, { money: 5000 });
const owned = (game: Game, land: Record<number, string>): Game => patch(game, 'politics', { owners: { ...(game.state.modules.politics as { owners: object }).owners, ...land } });
const fighting = (game: Game, ...wars: [string, string][]): Game => patch(game, 'diplomacy', { wars });
const fort = (game: Game, province: number, level: number): Game => patch(game, 'civilians', { forts: { ...(game.state.modules.civilians as { forts: object }).forts, [game.board.provinces.get(province)!.town!]: level } });
const told = (game: Game, order: string): Order[] => bot(game, US, PLAIN).filter((o) => o.order === order);
const targets = (orders: readonly Order[]): unknown[] => orders.map((o) => o.to);
const decide = (game: Game) => council(game, US, [FOE], [FOE], armyOf(game, US), () => false, 5000);
const hurt = (army: ReturnType<typeof troops>, losses: number) => army.map((r) => ({ ...r, losses }));

test('Ъ101: войну объявляют под готовый удар — есть цель, состав и деньги; в тот же ход войско идёт к цели', () => {
  const rest = [troops(WEST, 3, 14, 'musketeers'), troops('portugal', 12, 14, 'musketeers')];
  const ready = withArmy(border, host(US, 6, 12), troops(FOE, 9, 2), ...rest);
  assert.deepEqual(targets(told(ready, 'war')), [FOE]);
  assert.deepEqual(targets(told(ready, 'march')), [5], 'к границе у столицы врага');
  assert.deepEqual(targets(told(withStock(ready, US, { money: 100 }), 'war')), [], 'на поход нет денег');
  // Враг слабее, но стянет к цели все полки — и удара нет.
  const braced = withArmy(border, host(US, 6, 12), troops(FOE, 9, 2), troops(FOE, 7, 9, 'musketeers'), ...rest);
  assert.deepEqual(targets(told(braced, 'war')), []);
});

test('Ъ102: удара нет и у здорового войска — мир; войско вылечится и возьмёт — ждут, но предложенный мир принимают', () => {
  const war = (...army: ReturnType<typeof troops>[]): Game => fighting(withArmy(border, ...army), [US, FOE]);
  const peace = (game: Game): unknown[] => targets(told(game, 'peace'));
  assert.deepEqual(peace(war(troops(US, 5, 4), troops(FOE, 9, 8, 'musketeers'))), [FOE]);
  const tired = war(hurt(host(US, 5, 12), 45), troops(FOE, 9, 3, 'musketeers'));
  assert.ok(!campaign(tired, US, [FOE], armyOf(tired, US)), 'раненым не взять');
  assert.deepEqual(peace(tired), []);
  assert.deepEqual(peace(patch(tired, 'diplomacy', { offers: [[FOE, US]] })), [FOE]);
});

test('Ъ103: форт с гарнизоном, который не взять за бой, берут осадой — малая волна сбивает уровень, остальные берут; с помощью осаждённым осады нет', () => {
  const game = (far: number): Game => fighting(withArmy(fort(border, 9, 2), host(US, 5, 14), troops(FOE, 9, 4, 'musketeers'), troops(FOE, 7, far, 'musketeers')), [US, FOE]);
  const plan = besiegers(game(0), armyOf(game(0), US), 9)!;
  assert.deepEqual([plan.battles, plan.force.length < 10], [2, true]);
  const hit = decide(game(0)).attacks.find((o) => o.to === 9)!;
  assert.deepEqual([...(hit.regiments as string[])].sort(), plan.force.map((r) => r.id).sort());
  // Державе на помощь придут все её полки.
  assert.equal(besiegers(game(8), armyOf(game(8), US), 9), null);
  assert.ok(!targets(decide(game(8)).attacks).includes(9));
});

test('Ъ104: во взятую область, до которой враг достаёт, гарнизон встаёт раньше ударов', () => {
  const game = fighting(withArmy(owned(border, { 8: US }), host(US, 8, 8), host(FOE, 9, 6)), [US, FOE]);
  const { posts } = decide(game);
  assert.ok((posts.get(8)?.length ?? 0) > 0);
});

test('Ъ105: область, которую соседи врага тут же отобьют, не берут; столицу врага берут', () => {
  // Область 7 пуста, но рядом, в столице 9, стоит всё войско врага.
  const game = (guard: number): Game => fighting(withArmy(owned(border, { 8: US }), host(US, 8, 16), troops(FOE, 9, guard, 'musketeers')), [US, FOE]);
  assert.ok(!targets(decide(game(14)).attacks).includes(7));
  assert.ok(targets(decide(game(1)).attacks).includes(7));
  assert.ok(targets(decide(game(1)).attacks).includes(9), 'столица: с ней враг падает');
});

test('Ъ106: полки без дела идут в область у цели следующего похода, а без похода — никуда', () => {
  const game = (guard: number): Game => fighting(withArmy(border, host(US, 4, 4), host(US, 6, 4), troops(FOE, 9, guard, 'musketeers')), [US, FOE]);
  assert.equal(muster(game(1), US, [FOE], armyOf(game(1), US), () => false), 5);
  assert.equal(muster(game(14), US, [FOE], armyOf(game(14), US), () => false), null);
});

test('Ъ107: деньги на поход откладывают только на полки, которые в этот ход могут ударить', () => {
  const game = (province: number, money = 5000): Game => withStock(fighting(withArmy(border, troops(US, province, 6, 'musketeers'), troops(FOE, 9, 1)), [US, FOE]), US, { money });
  assert.equal(warChest(game(4), US, PLAIN), 0, 'стоят не у границы');
  assert.ok(warChest(game(5), US, PLAIN) > 0);
  assert.equal(warChest(game(5, 100), US, PLAIN), 0, 'на три полка не хватает — не запирают');
});

test('Ъ108: форт сперва ставят во взятой области у границы с врагом, где уже стоит гарнизон', () => {
  const bare = (game: Game): Game => fort(fort(game, 8, 0), 4, 0);
  const stock = { lumber: 50, castIron: 50, steel: 50, bronze: 50 };
  const game = withStock(fighting(withArmy(bare(owned(border, { 8: US })), host(US, 8, 4), troops(FOE, 9, 1)), [US, FOE]), US, stock);
  const engineer = { id: `${US}-engineer-1`, power: US, kind: 'engineer' as const, cell: game.board.provinces.get(6)!.town!, asleep: false };
  const town = (p: number) => game.board.cells[game.board.provinces.get(p)!.town!]!;
  const goes = (g: Game): unknown => fortify(g, US, engineer).map((o) => [o.x, o.y])[0];
  assert.deepEqual(goes(game), [town(8).x, town(8).y]);
  assert.deepEqual(goes(fighting(game)), [town(4).x, town(4).y], 'в мирное время — свои области раньше');
});

test('Ъ109: блокада держит войну, только пока флот запирает столицу этого врага', () => {
  const ship = (owner: string, kind: ShipKind, n: number, mission?: object) => ({ id: `${owner}-${kind}-${n}`, owner, kind, damage: 0, points: 0, ...(mission && { mission }) });
  const isles = fighting(withArmy(at(MAPS.islands(1), 30), troops(WEST, 3, 4), troops(US, 6, 12)), [US, WEST], [FOE, WEST]);
  const sea = (mission?: object): Game => patch(isles, 'navy', { ships: [ship(WEST, 'sloop', 1, mission), ship(WEST, 'sloop', 2)] });
  const idle = (game: Game): boolean => pointless(game, WEST, US, armyOf(game, WEST), true);
  const port = (power: string): number => capitalOf(pol(isles), power);
  assert.deepEqual([idle(sea()), idle(sea({ kind: 'blockade', port: port(US) })), idle(sea({ kind: 'blockade', port: port(FOE) }))], [false, false, true]);
});

test('Ъ192: стая запирает порт — с этим врагом не мирятся, даже если бить по нему больше нечем и он просит мира', () => {
  const ship = (owner: string, kind: ShipKind, n: number, more: object = {}) => ({ id: `${owner}-${kind}-${n}`, owner, kind, damage: 0, points: 0, ...more });
  const isles = patch(fighting(withArmy(at(MAPS.islands(1), 30), troops(WEST, 3, 2), troops(US, 6, 12)), [US, WEST]), 'diplomacy', { wars: [[US, WEST]], offers: [[US, WEST]] });
  const mission = { at: shoreOf(isles, 6)!, mission: { kind: 'blockade', courage: 'normal', port: capitalOf(pol(isles), US) } };
  const peace = (more?: object): unknown[] => bot(patch(isles, 'navy', { ships: [...[1, 2].map((n) => ship(WEST, 'sloop', n, more)), ship(US, 'carrack', 1)] }), WEST, PLAIN).filter((o) => o.order === 'peace').map((o) => o.to);
  assert.deepEqual([peace(), peace(mission)], [[US], []]);
});
