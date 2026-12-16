// Нападение на племена: правила Й16–Й19, Й50 и таблица «Чем берётся племя» свода «Новый Свет».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coastTouches, seaZones } from '../src/board/index.ts';
import type { RegimentKind } from '../src/content/index.ts';
import { resolveTurn, type Game, type GameEvent, type Order } from '../src/index.ts';
import { hiddenFrom } from '../src/modules/civilians/api.ts';
import { mission, shipOf, squads, why } from './fleets.ts';
import { go, hit } from './front.ts';
import { arm, at, civ, patch, pol, stocked } from './helpers.ts';
import { aid, dip, foe, said, standings, step, ties, to, warring } from './lands.ts';
import { charted, embassies, tribes } from './tribes.ts';

const [P, S] = ['portugal', 'spain'];
const FLEET = Array.from({ length: 4 }, (_, i) => `${P}-carrack-${i + 1}`);
const game0 = charted(stocked(tribes(), { [P]: { grain: 500, money: 9000 }, [S]: { grain: 500, money: 9000 } }));
const zoneOf = (province: number): number => seaZones(game0.board).cells.map((_, i) => i + 1).find((z) => coastTouches(game0.board, province, z))!;

/** К полкам стран добавлены полки держав: держава, вид, область, сколько. */
function troops(game: Game, ...list: [string, RegimentKind, number, number][]): Game {
  const count: Record<string, number> = {};
  const more = list.flatMap(([owner, kind, province, n]) =>
    Array.from({ length: n }, () => ({ id: `${owner}-${kind}-${(count[owner + kind] = (count[owner + kind] ?? 0) + 1)}`, owner, kind, province, losses: 0, points: 0 })));
  return patch(game, 'army', { regiments: [...arm(game), ...more] });
}
const names = (kind: RegimentKind, n: number, power = P): string[] => Array.from({ length: n }, (_, i) => `${power}-${kind}-${i + 1}`);
/** Четыре каракки Португалии у берега области; `kind` — задание. */
const ashore = (game: Game, province: number, kind = 'landing'): Game =>
  squads(game, { owner: P, kind: 'carrack', n: 4, at: zoneOf(province), mission: kind === 'landing' ? { kind, to: province } : kind });
const bought = (game: Game, ...lots: [x: number, y: number, power: string][]): Game =>
  patch(game, 'civilians', { ...civ(game), lots: Object.fromEntries(lots.map(([x, y, power]) => [at(game, x, y), power])) });
const dropped = (events: readonly GameEvent[]): string[] => said(events, 'army/orderDropped').map((d) => d.reason);
const bonds = (game: Game, power = P): unknown => dip(game).relations[power];
/** Португалия уже стоит в столице ацтеков, рядом — область 7; шесть рыцарей берут её наверняка. */
const inland = (game = game0): Game => troops(patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 6: P }, capitals: { ...pol(game).capitals, aztec: at(game, 2, 2) } }), [P, 'knights', 6, 6]);
const raid = hit(7, ...names('knights', 6));

test('Й16: племени войны не объявляют, атакуют сразу, а с моря — через ход после приказа landing; область должна быть открыта', () => {
  const blind = patch(game0, 'civilians', { ...civ(game0), seen: { [P]: [], [S]: [] } });
  for (const game of [game0, blind]) assert.equal(why(game, foe('tupi')), 'с племенем войны не объявляют');
  const start = troops(ashore(game0, 8, 'anchor'), [P, 'knights', 1, 6]);
  const [land, attack] = [mission(FLEET, 'landing', { to: 8 }, P), hit(8, ...names('knights', 6))];
  assert.equal(why(start, attack), 'область не граничит');
  const ready = step(start, [land]).game;
  assert.equal(shipOf(ready, FLEET[0]!)!.mission!.kind, 'landing');
  const { game, events } = step(ready, [attack]);
  assert.deepEqual([pol(game).owners[8], said(events, 'politics/fallen').map((f) => f.country), dip(game).wars], [P, ['tupi'], []]);
  // Открыта хоть одна клетка — можно; ни одной — нет, и берега держава не нащупает.
  const seeing = (g: Game, cells: number[]): Game => patch(g, 'civilians', { ...civ(g), seen: { ...civ(g).seen, [P]: cells } });
  assert.deepEqual([why(seeing(start, []), land), why(seeing(ready, []), attack)], Array(2).fill('область не открыта'));
  assert.equal(why(seeing(start, []), mission(FLEET, 'landing', { to: 7 }, P)), 'область не открыта');
  assert.deepEqual([why(seeing(start, [at(start, 12, 0)]), land), why(seeing(ready, [at(start, 12, 0)]), attack)], ['принят', 'принят']);
  // Старый Свет открыт всегда, а с малой страной по-прежнему нужна война.
  assert.equal(why(ashore(seeing(game0, []), 5, 'anchor'), mission(FLEET, 'landing', { to: 5 }, P)), 'войны с alba нет');
});

test('Й17: область с землёй другой державы атакуют только при войне с каждым покупателем; своя покупка не мешает', () => {
  const lot = bought(inland(), [2, 2, S], [1, 1, P]);
  assert.equal(why(bought(inland(), [1, 1, P]), raid), 'принят');
  assert.equal(why(bought(inland(), [3, 4, S]), raid), 'принят'); // покупка в соседней области
  assert.equal(why(lot, raid), 'войны с spain нет');
  // Объявили — в тот же ход приказ ещё не принят, в следующий область взята.
  const war = resolveTurn(lot, [foe(S), raid]);
  assert.deepEqual(said(war.events, 'engine/orderRejected').map((r) => r.reason), ['войны с spain нет']);
  assert.equal(pol(step(war.game, [raid]).game).owners[7], P);
  // Мир в ход атаки её отменяет.
  const truce = patch(warring(lot, [P, S]), 'diplomacy', { ...dip(warring(lot, [P, S])), offers: [[S, P]] });
  const peace = step(truce, [raid, foe(S, 'peace')]);
  assert.deepEqual([dropped(peace.events), pol(peace.game).owners[7]], [['мир'], 'aztec']);
  // Так же высадка: приказ не принят, а прежнее задание снимается.
  const sea = bought(troops(ashore(game0, 8), [P, 'knights', 1, 6]), [12, 2, S]);
  const land = mission(FLEET, 'landing', { to: 8 }, P);
  assert.deepEqual([why(sea, land), why(sea, hit(8, ...names('knights', 6)))], Array(2).fill('войны с spain нет'));
  assert.equal(shipOf(step(sea).game, FLEET[0]!)!.mission!.kind, 'anchor');
  assert.equal(why(warring(sea, [P, S]), land), 'принят');
  // В Старом Свете нужны обе войны: со страной и с покупателем.
  const alba = bought(ashore(game0, 5, 'anchor'), [12, 8, S]);
  const there = mission(FLEET, 'landing', { to: 5 }, P);
  assert.deepEqual([[], [[P, 'alba']], [[P, 'alba'], [P, S]]].map((wars) => why(warring(alba, ...(wars as [string, string][])), there)), ['войны с alba нет', 'войны с spain нет', 'принят']);
});

test('Й18: напал на племя — отношения с ним 0, представительство закрыто, помощь снята; был пакт — слово нарушено', () => {
  const friends = ties(embassies(inland(), P, 'aztec', 'tupi'), { relations: { [P]: { alba: 60, aztec: 80, tupi: 60 } }, aid: { [P]: { aztec: 100, tupi: 100 } } });
  // Один рыцарь отбит: напасть — уже довольно.
  const weak = hit(7, 'portugal-knights-1');
  const { game, events } = step(friends, [weak]);
  assert.equal(said(events, 'army/battle')[0].won, false);
  assert.deepEqual([bonds(game), dip(game).missions[P], dip(game).aid[P]], [{ alba: 60, aztec: 0, tupi: 61 }, { tupi: 'embassy' }, { tupi: 100 }]);
  assert.deepEqual([said(events, 'diplomacy/breach'), dip(game).standing['portugal|spain']], [[], 0]);
  // Пакт: минус 30 со всеми (Ы11), пакта больше нет.
  const sworn = patch(friends, 'diplomacy', { ...dip(friends), pacts: [[P, 'aztec'], [P, 'tupi']], aid: { [P]: {}, [S]: {} } });
  const broken = step(sworn, [weak]);
  assert.deepEqual(said(broken.events, 'diplomacy/breach'), [{ power: P, reason: 'pact' }]);
  assert.deepEqual([bonds(broken.game), dip(broken.game).pacts, dip(broken.game).standing['portugal|spain']], [{ alba: 30, aztec: 0, tupi: 30 }, [[P, 'tupi']], -30]);
  // Племя пало в тот же ход — слово всё равно нарушено.
  const fallen = step(sworn, [raid]);
  assert.deepEqual([said(fallen.events, 'politics/fallen').length, said(fallen.events, 'diplomacy/breach').length, bonds(fallen.game)], [1, 1, { alba: 30, tupi: 25 }]);
  // Консульство, оплаченное в ход нападения, не открывается.
  const order = to('aztec', 'consulate');
  assert.deepEqual(said(step(inland(), [weak, order]).events, 'diplomacy/orderDropped'), [{ order, reason: 'на племя напали в этот ход' }]);
});

test('Й19: за область Нового Света штрафов А16, Э10 и Ы4 нет, а остальные племена теряют по 5 отношений', () => {
  const liked = standings(ties(inland(), { relations: { [P]: { alba: 50, aztec: 50, tupi: 50 }, [S]: { alba: 50, aztec: 50, tupi: 50 } } }), { 'portugal|spain': 40 });
  const { game, events } = step(liked, [raid]);
  assert.equal(said(events, 'politics/captured').length, 1);
  assert.deepEqual([bonds(game), bonds(game, S), dip(game).standing['portugal|spain']], [{ alba: 50, tupi: 45 }, { alba: 50, tupi: 50 }, 40]);
  // Область Старого Света стоит по-прежнему: и странам, и племенам, и державам.
  const bare = patch(liked, 'army', { regiments: arm(liked).filter((r) => r.owner !== P) });
  const home = troops(patch(warring(bare, [P, S]), 'civilians', { ...civ(liked), forts: {} }), [P, 'knights', 1, 6]);
  const { 4: _, ...owners } = pol(home).owners;
  const old = step(ashore(patch(home, 'politics', { ...pol(home), owners }), 4), [hit(4, ...names('knights', 6))]);
  assert.equal(pol(old.game).owners[4], P);
  assert.deepEqual([bonds(old.game), dip(old.game).standing['portugal|spain']], [{ alba: 45, aztec: 45, tupi: 45 }, 35]);
});

test('Й50: область Нового Света открывается целиком тому, кто её захватил или получил', () => {
  const blind = patch(inland(), 'civilians', { ...civ(inland()), seen: { [P]: [at(game0, 2, 1)], [S]: [] } });
  const closed = (game: Game, power: string, province: number): number => {
    const hidden = hiddenFrom(game.board, game.state.settings, civ(game), power);
    return game.board.provinces.get(province)!.cells.filter((c) => hidden.has(c)).length;
  };
  const { game, events } = step(blind, [raid]);
  const size = (province: number): number => game.board.provinces.get(province)!.cells.length;
  assert.deepEqual([closed(blind, P, 7), closed(game, P, 7), closed(game, S, 7), closed(game, P, 8)], [size(7) - 1, 0, size(7), size(8)]);
  assert.ok(said(events, 'civilians/discovered').every((d) => d.power === P));
});

test('Чем берётся племя: таблица раздела 4', () => {
  const armies: [RegimentKind, number][][] = [[['knights', 3]], [['bowmen', 2], ['pikemen', 1]], [['pikemen', 6]], [['knights', 6]]];
  const result = (province: number, army: [RegimentKind, number][]): string => {
    const base = province === 5 ? warring(game0, [P, 'alba']) : game0;
    // В область 7 идут по суше, остальные берут с моря.
    const start = province === 7 ? inland(base) : ashore(base, province);
    const own = patch(start, 'army', { regiments: arm(start).filter((r) => r.owner !== P) });
    const ready = troops(own, ...army.map(([kind, n]): [string, RegimentKind, number, number] => [P, kind, province === 7 ? 6 : 1, n]));
    const { events, game } = step(ready, [hit(province, ...army.flatMap(([kind, n]) => names(kind, n)))]);
    const [fight] = said(events, 'army/battle');
    const lost = said(events, 'army/died').filter((d) => d.power === P).length + arm(game).filter((r) => r.owner === P && r.losses >= 50).length;
    return fight.won ? `взято${lost ? `, разбито ${lost}` : ''}` : 'отбито';
  };
  assert.deepEqual(armies.map((a) => result(7, a)), Array(4).fill('взято'));
  assert.deepEqual(armies.map((a) => result(8, a)), ['отбито', 'отбито', 'взято, разбито 1', 'взято, разбито 1']);
  assert.deepEqual(armies.map((a) => result(5, a)), Array(4).fill('отбито'));
});

test('За племя не заступаются: нападение не рождает просьбы о защите', () => {
  const { game, events } = step(embassies(inland(), S, 'aztec'), [hit(7, 'portugal-knights-1')]);
  assert.deepEqual([said(events, 'diplomacy/pleaded'), dip(game).pleas], [[], []]);
  assert.equal(why(game, { power: S, order: 'defend', minor: 'aztec' } as Order), 'страна не просит защиты');
  assert.equal(why(game, go(6, 'portugal-knights-2')), 'полк уже там');
});
