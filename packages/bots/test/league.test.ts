// Против растущего: свод «Соперники», Ъ132–Ъ138, Ъ170–Ъ174. Карта border: у держав по три области, столицы 3, 6, 9, 12, 15, 18; соседи — 2 и 6, 5 и 9, 8 и 12; для победы нужно 10.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenBy, type Game } from '@imp/rules';
import type { ShipKind } from '@imp/rules/content';
import { pairKey } from '@imp/rules/modules/diplomacy';
import { MAPS, SIX } from '../tournament/maps.ts';
import { realGame, worldOf } from '../tournament/fair/game.ts';
import { PLAIN, bot } from '../src/index.ts';
import { armyOf } from '../src/bot/force.ts';
import { quarry } from '../src/bot/hunt.ts';
import { leagueOf, sworn } from '../src/bot/league.ts';
import { answers } from '../src/bot/pledge.ts';
import { growthOf, mightOf, risingOf, runaway } from '../src/bot/leader.ts';
import { homeOf, minorsOf, neighboursOf, pol, powersOf, provincesOf } from '../src/bot/parts.ts';
import { landings } from '../src/bot/sea.ts';
import { forsaken, isSoft, softFor } from '../src/bot/soft.ts';
import { blockade } from '../src/bot/rear.ts';
import { host, patch, troops, withArmy, withScience, withStock } from './state.ts';

const [WEST, US, FOE, EAST] = ['england', 'france', 'holland', 'portugal'] as const;
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const border = at(MAPS.border(1), 30);
const owned = (game: Game, land: Record<number, string>): Game => patch(game, 'politics', { owners: { ...pol(game).owners, ...land } });
const fighting = (game: Game, ...wars: [string, string][]): Game => patch(game, 'diplomacy', { wars });
const told = (game: Game, power: string, order: string): unknown[] => bot(seenBy(game, power), power, { ...PLAIN, since: 200 }).filter((o) => o.order === order).map((o) => o.to);
/** У Голландии пять областей и девять полков; у соседей по шесть–семь: каждый слабее её, вместе сильнее. */
const ahead = (ours = 7, theirs = 6): Game => [US, EAST].reduce((g, p) => withStock(g, p, { money: 3000, grain: 300 }), withArmy(owned(border, { 13: FOE, 14: FOE }), host(US, 6, ours), troops(FOE, 9, 9, 'musketeers'), host(EAST, 12, theirs), troops(WEST, 3, 3), troops('spain', 15, 3), troops('sweden', 18, 3)));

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

test('Ъ194: в сговоре друг на друга не нападают и на вызов против своего не идут', () => {
  const game = ahead();
  assert.deepEqual([sworn(game, US, EAST), sworn(game, US, FOE), sworn(game, WEST, US)], [true, false, false]);
  // Португалия взяла у Англии область 2, и та зовёт союзника: пока он с Португалией в сговоре, не отвечает; кончился срок сговора (Ъ136) — идёт.
  const called = (turn: number): Game => at(patch(withStock(withArmy(owned(border, { 13: FOE, 14: FOE, 2: EAST }), host(US, 6, 8), troops(FOE, 9, 9, 'musketeers'), host(EAST, 12, 6), troops(WEST, 3, 3)), US, { money: 5000 }), 'diplomacy', { wars: [[EAST, WEST], [EAST, FOE]], alliances: [pairKey(US, WEST)], calls: [{ ally: US, victim: WEST, attacker: EAST }] }), turn);
  const both = [called(30), called(110)];
  assert.deepEqual(both.map((g) => sworn(g, US, EAST)), [true, false]);
  assert.deepEqual(both.map((g) => answers(g, US)), [[], [EAST]]);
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

/** У Голландии один полк, у остальных по шесть; наша область 8 граничит с её 7 (столицу до 25-го хода не берут, Ъ86). */
const bare = (turn: number, game = owned(border, { 8: US })): Game => withStock(at(withArmy(game, host(US, 8, 7), ...SIX.filter((p) => p !== US).map((p) => troops(p, 3 * SIX.indexOf(p) + 3, p === FOE ? 1 : 6, 'musketeers'))), turn), US, { money: 900, grain: 300 });

test('Ъ170: беззащитная держава — у кого полков вдвое меньше среднего у остальных, с 15-го хода', () => {
  assert.deepEqual([14, 15].map((turn) => isSoft(bare(turn), FOE)), [false, true]);
  assert.ok(!isSoft(bare(15), US));
});

test('Ъ171: беззащитную берут, не дожидаясь срока и порога характера и на другой войне; в союзники её не зовут', () => {
  assert.deepEqual(told(bare(16), US, 'war'), [FOE]);
  assert.deepEqual(told(fighting(bare(16), [US, WEST]), US, 'war'), [FOE]);
  const allied = patch(bare(16), 'diplomacy', { alliances: [pairKey(FOE, EAST)] });
  assert.deepEqual(softFor(allied, US), [], 'с союзником она не слабее нас');
  assert.ok(!SIX.some((p) => told(bare(30), p, 'ally').includes(FOE)));
  assert.ok(!told(fighting(bare(30), [US, FOE]), US, 'peace').includes(FOE), 'и миром войну не кончают');
});

test('Ъ172: кто ушёл вперёд хозяйством, тот растущий и без войска', () => {
  const cells = [7, 8, 9].flatMap((p) => border.board.provinces.get(p)!.cells.slice(0, 5));
  const game = bare(30, patch(border, 'civilians', { levels: Object.fromEntries(cells.map((c) => [c, 3])) }));
  assert.ok(growthOf(game, FOE) > growthOf(game, US) * 1.25);
  assert.equal(risingOf(game), FOE);
  assert.notEqual(risingOf(bare(30)), FOE);
});

test('Ъ173: до растущего за морем достаёт сговор на кораблях, а к беззащитному плывут и на своём материке', () => {
  const ship = (owner: string, n: number) => ({ id: `${owner}-carrack-${n}`, owner, kind: 'carrack', damage: 0, points: 0 });
  const isle = at(MAPS.islands(1), 30);
  const cells = [7, 8, 9].flatMap((p) => isle.board.provinces.get(p)!.cells.slice(0, 5));
  const game = (n: number): Game => patch(patch(withArmy(isle, troops(US, 6, 6), troops(WEST, 3, 6), troops(FOE, 9, 1), troops(EAST, 12, 1)), 'civilians', { levels: Object.fromEntries(cells.map((c) => [c, 3])) }), 'navy', { ships: [US, WEST].flatMap((p) => Array.from({ length: n }, (_, i) => ship(p, i + 1))) });
  assert.deepEqual([leagueOf(game(0)), leagueOf(game(2))?.members], [null, [WEST, US]]);
  // Настоящий мир: от нас до жертвы по суше — через чужих.
  const land = realGame(worldOf('real', 1)!);
  const [we, far] = powersOf(land).flatMap((p) => powersOf(land).filter((q) => q !== p && !provincesOf(land, p).some((a) => neighboursOf(land.board, a).some((b) => pol(land).owners[b] === q))).map((q) => [p, q] as const)).find(([p, q]) => {
    const scene = (guard: number): Game => patch(at(withArmy(land, host(p, homeOf(land, p), 8), ...powersOf(land).filter((x) => x !== p).map((x) => troops(x, homeOf(land, x), x === q ? guard : 8))), 30), 'navy', { ships: [1, 2, 3, 4].map((n) => ship(p, n)) });
    return landings(scene(1), p, [q], armyOf(scene(1), p)).length > 0 && landings(scene(8), p, [q], armyOf(scene(8), p)).length === 0;
  }) ?? [];
  assert.ok(we && far);
});

test('Ъ170, Ъ174: выросший с малым войском — добыча; союз его не прикрывает: союзник уходит и через ход идёт на него сам', () => {
  // Случай из партии автора: 18 рабочих против 5–11, четыре полка против семи, союз с соседом.
  const crew = (game: Game, n: number): Game => patch(game, 'industry', { workers: Object.fromEntries(SIX.map((p) => [p, { ...(game.state.modules.industry as any).workers[p], peasant: { total: p === FOE ? n : 8, sick: 0 } }])) });
  // Поля подняты у всех одинаково: по три клетки в столичной области.
  const tilled = patch(border, 'civilians', { levels: Object.fromEntries([3, 6, 9, 12, 15, 18].flatMap((p) => border.board.provinces.get(p)!.cells.slice(0, 3).map((c) => [c, 1]))) });
  const scene = (turn: number, n: number, ...pairs: [string, string][]): Game => patch(crew(withStock(at(withArmy(owned(tilled, { 8: US }), host(US, 8, 7), ...SIX.filter((p) => p !== US).map((p) => troops(p, 3 * SIX.indexOf(p) + 3, p === FOE ? 4 : 7, 'musketeers'))), turn), US, { money: 2000, grain: 300 }), n), 'diplomacy', { alliances: pairs.map(([a, b]) => pairKey(a, b)) });
  assert.deepEqual([isSoft(scene(48, 8), FOE), isSoft(scene(48, 24), FOE)], [false, true]);
  const friends = scene(48, 24, [US, FOE]);
  assert.deepEqual([told(friends, US, 'leave'), told(friends, US, 'war')], [[FOE], []], 'сперва выйти');
  assert.deepEqual(told(scene(49, 24), US, 'war'), [FOE], 'на следующий ход — война');
  assert.deepEqual(softFor(scene(48, 24, [EAST, FOE]), US), [FOE], 'чужой союз с ней не в счёт');
  // В начале союз бережёт и беззащитного.
  const weak = (turn: number): Game => patch(bare(turn), 'diplomacy', { alliances: [pairKey(EAST, FOE)] });
  assert.deepEqual([forsaken(weak(30), FOE), forsaken(weak(40), FOE)], [false, true]);
});
