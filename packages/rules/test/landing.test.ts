// Высадка: правила Щ42–Щ48 свода «Флот», по одному тесту на правило. Карта — sea.ts: область Англии 1, Франции 2, между ними море; для Щ47 — islands.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portZone } from '../src/board/index.ts';
import type { RegimentKind } from '../src/content/index.ts';
import { loadGame, resolveTurn, saveGame, type Game, type GameEvent, type Order } from '../src/index.ts';
import { E, F, mission, sail, shipOf, squads, why, type Squad } from './fleets.ts';
import { go, hit, post } from './front.ts';
import { arm, built, civ, patch, pol, stocked, studying } from './helpers.ts';
import { foe, said, step, warring } from './lands.ts';
import { islands } from './islands.ts';
import { sea } from './sea.ts';

const H = 'holland';
const islandsGame = islands();
const FLEET = ['england-carrack-1', 'england-carrack-2'];
const THERE = { kind: 'landing', to: 2 };
type Posts = [owner: string, kind: RegimentKind, province: number, losses?: number][];
const knights = (n: number, province = 1): Posts => Array.from({ length: n }, () => [E, 'knights', province]);
const names = (from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `england-knights-${from + i}`);

/** Англия и Франция воюют, фортов нет, две каракки держат высадку у области 2; `more` — другие корабли. */
function shore(posts: Posts, more: Squad[] = [], fleet: Partial<Squad> = {}): Game {
  const rich = stocked(sea(), { [E]: { grain: 500 }, [F]: { grain: 500 }, [H]: { grain: 500 } });
  const game = squads(warring(rich, [E, F]), { owner: E, kind: 'carrack', n: 2, at: 2, mission: THERE, ...fleet }, ...more);
  return post(patch(game, 'civilians', { ...civ(game), forts: {} }), posts);
}
const owning = (game: Game, owners: Record<number, string>): Game => patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, ...owners } });
const dropped = (events: readonly GameEvent[]): string[] => said(events, 'army/orderDropped').map((d) => d.reason);
const died = (events: readonly GameEvent[]): string[] => said(events, 'army/died').map((d) => `${d.regiment}: ${d.reason}`);
const fates = (events: readonly GameEvent[]): unknown[] => said(events, 'navy/landing').map((l) => [l.landed, l.ships.map((s: { fate: string }) => s.fate)]);
const homes = (game: Game): number[] => arm(game).filter((r) => r.owner === E).map((r) => r.province);
/** Дозор Франции: слабый топит только избитую каракку и проигрывает, сильный топит первую и выигрывает. */
const WEAK: Squad = { owner: F, kind: 'carrack', at: 2, mission: 'patrol', courage: 'bold' };
const STRONG: Squad = { owner: F, kind: 'sloop', n: 2, at: 2, mission: 'patrol', courage: 'bold' };
/** Первая каракка избита: её потопит и слабый дозор. */
const battered = (game: Game): Game => patch(game, 'navy', { ships: (game.state.modules.navy as { ships: object[] }).ships.map((s, i) => (i ? s : { ...s, damage: 85 })) });

test('Щ42: высадку готовят за ход до атаки: флот встал у берега — в следующий ход полки атакуют, если он ещё стоит', () => {
  const start = shore(knights(2), [], { mission: 'anchor' });
  const attack = hit(2, ...names(1, 2));
  assert.equal(why(start, attack), 'область не граничит');
  // Приказ встать и атака в один ход не годятся.
  const ready = step(start, [mission(FLEET, 'landing', { to: 2 })]);
  assert.deepEqual(fates(ready.events), []);
  assert.equal(why(ready.game, attack), 'принят');
  const { game, events } = step(ready.game, [attack]);
  assert.deepEqual([pol(game).owners[2], homes(game), fates(events)], [E, [2, 2], [[true, ['held', 'held']]]]);
  // Флот ушёл или сменил задание в ход атаки.
  for (const order of [sail(ready.game, FLEET, 'home'), mission(FLEET, 'patrol')]) {
    const gone = step(ready.game, [attack, order]);
    assert.deepEqual([dropped(gone.events), said(gone.events, 'army/battle'), homes(gone.game)], [['высадка сорвана'], [], [1, 1]]);
  }
  // Ничья область — без войны.
  const free = patch(shore(knights(1)), 'politics', { ...pol(start), owners: Object.fromEntries(Object.entries(pol(start).owners).filter(([p]) => p !== '3')) });
  const nobody = squads(warring(free), { owner: E, kind: 'carrack', at: 3, mission: { kind: 'landing', to: 3 } });
  assert.equal(pol(step(nobody, [hit(3, ...names(1, 1))]).game).owners[3], E);
});

test('Щ54: область взята — флот сразу на стоянке и свободен; атака отбита — высадку держит дальше', () => {
  const orders = (game: Game) => FLEET.map((id) => shipOf(game, id)!.mission!.kind);
  const won = step(shore(knights(2), [], { courage: 'bold' }), [hit(2, ...names(1, 2))]);
  assert.equal(pol(won.game).owners[2], E);
  assert.deepEqual([orders(won.game), shipOf(won.game, FLEET[0]!)!.at, shipOf(won.game, FLEET[0]!)!.mission!.courage], [['anchor', 'anchor'], 2, 'bold']);
  const held = step(shore([...knights(1), ...Array.from({ length: 8 }, (): Posts[number] => [F, 'knights', 2])]), [hit(2, ...names(1, 1))]);
  assert.equal(pol(held.game).owners[2], F);
  assert.deepEqual(orders(held.game), ['landing', 'landing']);
});

test('Щ42: мир в ход атаки отменяет и высадку', () => {
  const { game, events } = step(shore(knights(1)), [hit(2, ...names(1, 1)), foe(F, 'peace', E), foe(E, 'peace', F)]);
  assert.deepEqual([dropped(events), fates(events), homes(game)], [['мир'], [], [1]]);
});

test('Щ43: через море атакуют из области с портом, где бы он ни был; столица — порт', () => {
  // У Англии ещё область 4: в ней стоит второй рыцарь.
  const start = owning(shore([...knights(1), ...knights(1, 4)]), { 4: E });
  assert.equal(why(start, hit(2, ...names(1, 1))), 'принят');
  const cell = start.board.cells.find((c) => c.province === 4 && c.river)!;
  const without = patch(start, 'civilians', { ...civ(start), ports: [] });
  assert.equal(why(without, hit(2, ...names(1, 1))), 'принят');
  assert.equal(why(without, hit(2, ...names(1, 2))), 'в области полка нет порта');
  assert.equal(why(built(without, { ports: [[cell.x, cell.y]] }), hit(2, ...names(1, 2))), 'принят');
});

test('Щ44: полк занимает один трюм; лишний приказ не принят, а из нескольких отпадают те, кому не хватило места', () => {
  const start = shore(knights(7));
  assert.equal(why(start, hit(2, ...names(1, 6))), 'принят');
  assert.equal(why(start, hit(2, ...names(1, 7))), 'не хватает трюмов');
  const { game, events } = step(start, [hit(2, ...names(1, 4)), hit(2, ...names(5, 7))]);
  assert.deepEqual([dropped(events), homes(game)], [['нет места на кораблях'], [2, 2, 2, 2, 1, 1, 1]]);
  // Одна каракка ушла: места осталось на троих.
  const half = step(start, [hit(2, ...names(1, 4)), hit(2, ...names(5, 7)), sail(start, FLEET.slice(1), 'home')]);
  assert.deepEqual([dropped(half.events), homes(half.game)], [['нет места на кораблях'], [1, 1, 1, 1, 2, 2, 2]]);
});

test('Щ45: полки грузятся по порядку приказов на корабли по порядку постройки; с потопленным гибнут его полки', () => {
  const orders = [hit(2, ...names(5, 6)), hit(2, ...names(1, 4))];
  const { game, events } = step(battered(shore(knights(6), [WEAK])), orders);
  assert.deepEqual(fates(events), [[true, ['sunk', 'held']]]);
  // На первой каракке — пятый, шестой и первый; второй приказ продолжают остальные трое.
  assert.deepEqual(died(events), ['england-knights-5: утонул', 'england-knights-6: утонул', 'england-knights-1: утонул']);
  assert.deepEqual([dropped(events), homes(game), pol(game).owners[2]], [['высадка сорвана'], [2, 2, 2], E]);
});

test('Щ46: флот проиграл или уклонился — высадки нет, неутонувшие остаются дома и защищают его', () => {
  const six = hit(2, ...names(1, 6));
  const beaten = step(shore(knights(6), [STRONG]), [six]);
  assert.deepEqual([fates(beaten.events), died(beaten.events).length, dropped(beaten.events), homes(beaten.game)], [[[false, ['sunk', 'gone']]], 3, ['высадка сорвана'], [1, 1, 1]]);
  assert.ok(![undefined, 2].includes(shipOf(beaten.game, FLEET[1]!)!.at)); // Щ33: отошёл в соседнюю зону
  // Галеон медленнее каракк: они уходят целыми.
  const dodged = step(shore(knights(6), [{ owner: F, kind: 'galleon', at: 2, mission: 'patrol' }]), [six]);
  assert.deepEqual([said(dodged.events, 'navy/evaded').length, fates(dodged.events), died(dodged.events), homes(dodged.game).length], [1, [[false, ['gone', 'gone']]], [], 6]);
  // Оставшиеся дома бьются с чужим десантом.
  const raid: Squad[] = [STRONG, { owner: F, kind: 'fluyte', at: 1, mission: { kind: 'landing', to: 1 } }];
  const both = step(shore([...knights(6), [F, 'levies', 2]], raid), [six, hit(1, 'france-levies-1')]);
  assert.deepEqual(said(both.events, 'army/battle').map((b) => [b.attacker, b.won, b.losses.length]), [['france', false, 4]]);
});

test('Щ47: десант и пришедшие по суше — одна армия; после неудачи возвращаются без кораблей', () => {
  // Острова по три области: у Франции 4, 5 и столица 6. Англия держит область 4, остальные полки — за морем, в столице 3.
  const at = portZone(islandsGame.board, pol(islandsGame).capitals[F]!)!;
  const start = (posts: Posts): Game => {
    const game = squads(warring(stocked(islandsGame, { [E]: { grain: 500 } }), [E, F]), { owner: E, kind: 'carrack', at, mission: { kind: 'landing', to: 6 } });
    return owning(post(patch(game, 'civilians', { ...civ(game), forts: {} }), posts), { 4: E });
  };
  const won = step(start([...knights(1, 4), ...knights(1, 3), [F, 'levies', 6]]), [hit(6, ...names(1, 1)), hit(6, ...names(2, 2))]);
  assert.deepEqual([said(won.events, 'army/battle').map((b) => [b.won, b.losses.length]), homes(won.game)], [[[true, 3]], [6, 6]]);
  assert.equal(said(won.events, 'army/battle')[0].landing, undefined); // Ч45: один полк пришёл по суше — это не высадка
  // Отбиты: лучника разбила пушка форта; разбитый тоже возвращается (Ч20), ополчение — за море.
  const walled = patch(start([[E, 'bowmen', 4], [E, 'levies', 3]]), 'civilians', civ(islandsGame));
  const lost = step(walled, [hit(6, 'england-bowmen-1', 'england-levies-1')]);
  assert.deepEqual([said(lost.events, 'army/battle')[0].won, died(lost.events), homes(lost.game)], [false, [], [4, 3]]);
  // Смешанный приказ отпадает целиком, если высадка сорвана.
  const alone = start([...knights(1, 4), ...knights(1, 3), [F, 'levies', 6]]);
  const off = step(alone, [hit(6, ...names(1, 2)), sail(alone, FLEET.slice(0, 1), 'home')]);
  assert.deepEqual([dropped(off.events), homes(off.game)], [['высадка сорвана'], [4, 3]]);
});

test('Щ48: переход по своей земле через море кораблей не требует, и блокада ему не мешает', () => {
  const start = owning(squads(shore(knights(1)), { owner: F, kind: 'sloop', n: 2, at: 1, mission: { kind: 'blockade', port: pol(sea()).capitals[E]! } }), { 4: E });
  const { game, events } = step(start, [go(4, ...names(1, 1))]);
  assert.deepEqual([homes(game), dropped(events)], [[4], []]);
});

test('Ы32: высадка присоединённой в этот ход державы отпадает вместе с кораблями', () => {
  const wide = owning(shore([...knights(1), ...Array.from({ length: 3 }, (): Posts[number] => [H, 'knights', 3])]), { 4: H, 5: H });
  const start = studying(wide, { known: ['diplomaticExpertise', 'empireBuilding'] }, H);
  const { game, events } = step(start, [hit(2, ...names(1, 1)), { power: H, order: 'absorb', to: E }, { power: E, order: 'yield', to: H }]);
  assert.deepEqual([dropped(events), fates(events), said(events, 'army/battle'), shipOf(game, FLEET[0]!)], [['держава присоединилась в этот ход'], [], [], undefined]);
});

test('Щ42–Щ46: пример раздела 7 своими приказами; через сохранение совпадает точь-в-точь', () => {
  const run = (pass: (game: Game) => Game): { game: Game; events: GameEvent[] } => {
    let game = shore([...knights(7)], [], { at: undefined });
    const plan: ((game: Game) => Order[])[] = [(g) => [sail(g, FLEET, 2)], () => [mission(FLEET, 'landing', { to: 2 })], () => [hit(2, ...names(1, 6))]];
    const events: GameEvent[] = [];
    for (const orders of plan) {
      const result = resolveTurn(pass(game), orders(game));
      events.push(...result.events);
      game = result.game;
    }
    return { game, events };
  };
  const [plain, saved] = [run((g) => g), run((g) => loadGame(saveGame(g)))];
  assert.deepEqual([said(plain.events, 'engine/orderRejected'), homes(plain.game)], [[], [2, 2, 2, 2, 2, 2, 1]]);
  assert.deepEqual([saved.events, saveGame(saved.game)], [plain.events, saveGame(plain.game)]);
});
