// Против растущего: свод «Соперники», Ъ132–Ъ138. Карта border: у держав по три области, столицы 3, 6, 9, 12, 15, 18; соседи — 2 и 6, 5 и 9, 8 и 12; для победы нужно 10.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenBy, type Game } from '@imp/rules';
import type { ShipKind } from '@imp/rules/content';
import { pairKey } from '@imp/rules/modules/diplomacy';
import { MAPS, SIX } from '../tournament/maps.ts';
import { PLAIN, bot } from '../src/index.ts';
import { armyOf } from '../src/bot/force.ts';
import { quarry } from '../src/bot/hunt.ts';
import { leagueOf } from '../src/bot/league.ts';
import { mightOf, risingOf, runaway } from '../src/bot/leader.ts';
import { minorsOf, neighboursOf, pol, powersOf, provincesOf } from '../src/bot/parts.ts';
import { blockade } from '../src/bot/rear.ts';
import { host, patch, troops, withArmy, withScience, withStock } from './state.ts';

const [WEST, US, FOE, EAST] = ['england', 'france', 'holland', 'portugal'] as const;
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const border = at(MAPS.border(1), 30);
const owned = (game: Game, land: Record<number, string>): Game => patch(game, 'politics', { owners: { ...pol(game).owners, ...land } });
const fighting = (game: Game, ...wars: [string, string][]): Game => patch(game, 'diplomacy', { wars });
const told = (game: Game, power: string, order: string): unknown[] => bot(seenBy(game, power), power, { ...PLAIN, since: 200 }).filter((o) => o.order === order).map((o) => o.to);
/** У Голландии пять областей и девять полков; у соседей по шесть–семь: каждый слабее её, вместе сильнее. */
const ahead = (ours = 7, theirs = 6): Game => [US, EAST].reduce((g, p) => withStock(g, p, { money: 3000, grain: 300 }), withArmy(owned(border, { 13: FOE, 14: FOE }), host(US, 6, ours), troops(FOE, 9, 9, 'musketeers'), host(EAST, 12, theirs), troops(WEST, 3, 1), troops('spain', 15, 1), troops('sweden', 18, 1)));

test('Ъ132: сила — области, застройка, полки и науки одним числом; сильнейшего все видят одного и того же', () => {
  const even = withArmy(border, ...SIX.map((p, i) => troops(p, 3 * i + 3, 4)));
  const more = (game: Game): boolean => mightOf(game, FOE) > mightOf(even, FOE);
  const cell = even.board.provinces.get(9)!.cells[0]!;
  assert.ok([owned(even, { 13: FOE }), withArmy(even, ...SIX.map((p, i) => troops(p, 3 * i + 3, p === FOE ? 9 : 4))), withScience(even, FOE, 'bayonet', 'navigation', 'printingPress', 'smelting', 'ironMining', 'moneyLending', 'landEnclosure', 'universal', 'roadConstruction', 'horseArtillery', 'university'), patch(even, 'civilians', { levels: { [cell]: 3 } })].every(more));
  assert.equal(risingOf(even), null);
  assert.deepEqual(powersOf(border).map((p) => risingOf(seenBy(ahead(), p))), SIX.map(() => FOE));
});

test('Ъ133: поодиночке слабее растущего, вместе сильнее — войну объявляют разом; слабый один не лезет', () => {
  assert.equal(runaway(ahead()), FOE);
  assert.deepEqual(leagueOf(ahead()), { foe: FOE, members: [US, EAST] });
  assert.deepEqual([told(ahead(), US, 'war'), told(ahead(), EAST, 'war'), told(ahead(), WEST, 'war')], [[FOE], [FOE], []]);
  assert.equal(leagueOf(ahead(7, 3)), null, 'один — не сговор');
  assert.equal(leagueOf(ahead(5, 5)), null, 'и вместе слабее');
  assert.equal(leagueOf(patch(ahead(), 'diplomacy', { alliances: [pairKey(FOE, EAST)] })), null, 'союзник растущего не в счёт');
});

test('Ъ134: растущий снимет к цели не больше половины полков, а связана половина другой войной — никого', () => {
  // Полки растущего далеко, в области 14; рядом с нами его столица пуста.
  const scene = (wars: [string, string][]): Game => fighting(withStock(at(withArmy(owned(border, { 13: FOE, 14: FOE }), host(US, 5, 10), troops(FOE, 14, 9, 'musketeers'), troops(EAST, 12, 5)), 30), US, { money: 5000 }), ...wars);
  const wars = (game: Game): unknown[] => bot(game, US, { ...PLAIN, press: true }).filter((o) => o.order === 'war').map((o) => o.to);
  assert.deepEqual(wars(scene([[EAST, FOE]])), [FOE]);
});

test('Ъ135: из врагов флот запирает сперва растущего', () => {
  const ship = (owner: string, kind: ShipKind, n: number) => ({ id: `${owner}-${kind}-${n}`, owner, kind, damage: 0, points: 0 });
  const isle = at(MAPS.islands(1), 30);
  const fleet = [ship(WEST, 'sloop', 1), ship(WEST, 'sloop', 2)];
  const target = (big: string): unknown => {
    const game = patch(withArmy(owned(isle, Object.fromEntries([13, 14, 16, 17].map((p) => [p, big]))), troops(big, 13, 9)), 'navy', { ships: [...fleet, ship(big, 'sloop', 1), ...[US, FOE].flatMap((p) => [1, 2].map((n) => ship(p, 'carrack', n)))] }); // в портах есть что ловить (Ъ188)
    assert.equal(risingOf(game), big);
    return JSON.stringify(blockade(game, WEST, [US, FOE], fleet));
  };
  assert.notEqual(target(US), target(FOE));
});

test('Ъ136: в сговоре мирятся между собой, а с растущим — нет; после 105-го хода сговора нет', () => {
  const war = fighting(ahead(), [US, EAST], [US, FOE]);
  assert.deepEqual([told(war, US, 'peace'), told(war, EAST, 'peace')], [[EAST], [US]]);
  assert.equal(leagueOf(at(ahead(), 106)), null);
});

test('Ъ137: пока есть растущий, союзника ищет каждый, кроме него', () => {
  // Никому никто не угрожает: войска поровну.
  const army = SIX.map((p, i) => troops(p, 3 * i + 3, 4));
  const courts = (game: Game): unknown[] => SIX.filter((p) => told(withArmy(game, ...army), p, 'ally').length);
  assert.deepEqual(courts(border), []);
  const seekers = courts(owned(border, { 13: FOE }));
  assert.ok(seekers.length >= 2 && !seekers.includes(FOE), String(seekers));
});

test('Ъ138: из малых стран раньше берут ту, которую обхаживает растущий', () => {
  const map = at(MAPS.neighbours(1), 50);
  const beside = (p: string): string[] => minorsOf(map).filter((m) => provincesOf(map, m).some((q) => neighboursOf(map.board, q).some((n) => pol(map).owners[n] === p)));
  const we = powersOf(map).find((p) => beside(p).length > 1)!;
  const big = powersOf(map).find((p) => p !== we)!;
  const base = withStock(withArmy(map, provincesOf(map, we).flatMap((p) => host(we, p, 8)), troops(big, provincesOf(map, big)[0]!, 60)), we, { money: 9000 });
  assert.equal(risingOf(base), big);
  const pick = (courted: string[]): string | undefined => quarry(patch(base, 'diplomacy', { missions: { [big]: Object.fromEntries(courted.map((m) => [m, 'consulate'])) } }), we, armyOf(base, we), [], () => false);
  const first = pick([]);
  assert.ok(first);
  assert.ok(beside(we).filter((m) => m !== first).some((m) => pick([m]) === m));
});
