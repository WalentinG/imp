// Корабли и трюмы: правила Щ1–Щ14, Щ49 свода «Флот», по одному тесту на правило. Часть 8а.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHIPS, SHIP_KINDS, TECHS, TECH_IDS, isNewWorldTech, type ShipKind, type TechId } from '../src/content/index.ts';
import { loadGame, resolveTurn, saveGame, validate, type Game, type Order } from '../src/index.ts';
import { holdsOf, type Built, type Holds } from '../src/modules/navy/api.ts';
import { shipOpen } from '../src/modules/technology/api.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { arm, built, civ, duo, fleet, ind, nav, patch, shelf, solo, staff, stocked, tec, turn } from './helpers.ts';
import { front, hit } from './front.ts';
import { said as saidIn, step } from './lands.ts';
import { SIX } from './six.ts';
import { twelve } from './twelve.ts';

const P = 'portugal';
const build = (kind: string, count = 1, power = P): Order => ({ power, order: 'build', kind, count });
const why = (game: Game, order: Order): string => {
  const verdict = validate(game, order);
  return verdict.ok ? 'принят' : verdict.reason;
};
const hulls = (...known: TechId[]): Game => solo({ technology: { known } });
const order = (split: unknown): Order => ({ power: P, order: 'holds', split });
const said = <T>(game: Game, type: string, orders: Order[] = []): T[] => resolveTurn(game, orders).events.filter((e) => e.type === type).map((e) => e.data as T);

test('раздел 2: таблица на 12 кораблей, роды и цены по своду', () => {
  assert.equal(SHIP_KINDS.length, 12);
  assert.deepEqual(SHIP_KINDS.filter((k) => SHIPS[k].class === 'merchant'), ['carrack', 'fluyte', 'trader', 'indiaman', 'clipper', 'steamship']);
  assert.deepEqual(SHIP_KINDS.filter((k) => SHIPS[k].class === 'fast'), ['sloop', 'frigate', 'raider']);
  assert.deepEqual(SHIP_KINDS.filter((k) => SHIPS[k].class === 'battle'), ['galleon', 'shipOfTheLine', 'ironclad']);
  assert.deepEqual(SHIPS.shipOfTheLine.cost, { lumber: 14, bronze: 8, cloth: 4 });
  assert.deepEqual([SHIPS.carrack.holds, SHIPS.indiaman.holds, SHIPS.steamship.holds, SHIPS.raider.holds], [3, 8, 10, 0]);
});

test('Щ1: корабль принадлежит державе; имя — держава, вид и номер, у каждой державы свой счёт', () => {
  const ships = nav(duo()).ships;
  assert.deepEqual(ships.map((s) => s.id), ['portugal-carrack-1', 'portugal-carrack-2', 'spain-carrack-1', 'spain-carrack-2']);
  assert.deepEqual(ships[0], { id: 'portugal-carrack-1', owner: P, kind: 'carrack', damage: 0, points: 0 });
});

test('Щ2: держава начинает с двумя каракками, у малых стран кораблей нет; настройка navy.start меняет список', () => {
  assert.deepEqual(nav(solo()).ships.map((s) => s.kind), ['carrack', 'carrack']);
  const map = nav(twelve()).ships; // шесть держав и шесть малых стран на карте
  assert.equal(map.length, 12);
  assert.deepEqual([...new Set(map.map((s) => s.owner))], [...SIX]);
  assert.deepEqual(nav(duo({ navy: { start: ['galleon'] } })).ships.map((s) => s.id), ['portugal-galleon-1', 'spain-galleon-1']);
  assert.deepEqual(nav(solo({ navy: { start: [] } })).ships, []);
  assert.throws(() => solo({ navy: { start: ['raft'] } }), /нет корабля raft/);
});

test('Щ12: трюмы державы — сумма трюмов её кораблей; приказ holds не раздаёт больше', () => {
  assert.equal(holdsOf(nav(solo()), P), 6);
  assert.equal(holdsOf(nav(solo(fleet(9))), P), 9);
  assert.equal(holdsOf(nav(solo({ navy: { start: ['indiaman', 'sloop'] } })), P), 9);
  assert.deepEqual(said<Holds>(solo(), 'navy/holds'), [{ power: P, holds: 6 }]);
  assert.equal(validate(solo(), order({ grain: 3, fish: 3 })).ok, true);
  assert.deepEqual(validate(solo(), order({ grain: 4, fish: 3 })), { ok: false, reason: 'трюмов всего 6, а роздано 7' });
  assert.equal(validate(solo(), order({ ivory: 1 })).ok, false);
  assert.equal(said<Shipment>(built(solo(fleet(0)), { ports: [[1, 4]], levels: [[1, 4, 1]] }), 'transport/shipped')[0]!.holdsUsed, 0);
});

test('Щ14: трюмов стало меньше, чем роздано, — деление урезается с конца порядка товаров', () => {
  const port = { ports: [[1, 4]] as [number, number][], levels: [[1, 4, 1], [2, 4, 1], [1, 5, 2]] as [number, number, number][] };
  const game = turn(built(solo(fleet(3)), port), [order({ wool: 2, timber: 1 })]);
  assert.deepEqual(said<Shipment>(game, 'transport/shipped')[0]!.byWater, { wool: 2, timber: 1 });
  // Остался один трюм: сперва уходит древесина, потом лишняя шерсть.
  const smaller = patch(game, 'navy', { ships: [{ id: 'portugal-sloop-1', owner: P, kind: 'sloop', damage: 0, points: 0 }] });
  assert.deepEqual(said<Shipment>(smaller, 'transport/shipped')[0]!.byWater, { wool: 1 });
  assert.equal(said<Shipment>(smaller, 'transport/shipped')[0]!.holdsUsed, 1);
});

test('Щ3: корабль стоит материалов и одного крестьянина; платят в фазе 0, раньше полков', () => {
  const game = hulls('superiorHullDesign');
  const [idle, bought] = [turn(game), turn(game, [build('fluyte')])];
  assert.deepEqual(['lumber', 'castIron', 'cloth'].map((g) => shelf(idle)[g as 'lumber'] - shelf(bought)[g as 'lumber']), [7, 2, 2]);
  assert.equal(ind(idle).workers[P]!.peasant.total - ind(bought).workers[P]!.peasant.total, 1);
  const events = resolveTurn(game, [build('fluyte')]).events.map((e) => e.type);
  assert.ok(events.indexOf('stock/spent') < events.indexOf('navy/built'), 'материалы списаны в фазе 0, корабль появился позже');
  // Крестьянин один: корабль берёт его первым, полк остаётся без него.
  const one = staff(solo(), { peasant: 1 });
  const both = resolveTurn(one, [{ power: P, order: 'enlist', kind: 'levies', count: 1 }, build('carrack')]);
  assert.deepEqual(both.events.filter((e) => e.type === 'navy/built').map((e) => (e.data as Built).kind), ['carrack']);
  assert.deepEqual(both.events.filter((e) => e.type === 'army/orderDropped').map((e) => (e.data as { reason: string }).reason), ['не хватает крестьян']);
  assert.equal(arm(both.game).length, 0);
  // Материалов на два приказа не хватает: оплачен первый.
  const rich = resolveTurn(solo(), [build('carrack', 2), build('carrack', 2)]);
  assert.equal(rich.events.filter((e) => e.type === 'navy/built').length, 2);
  assert.deepEqual(rich.events.filter((e) => e.type === 'navy/orderDropped').map((e) => (e.data as { reason: string }).reason), ['не хватило материалов', 'не хватило материалов']);
  // Проверка приказа.
  assert.equal(why(solo(), build('raft')), 'нет такого вида корабля');
  assert.equal(why(solo(), build('fluyte')), 'нужна наука');
  assert.equal(why(solo(), build('carrack', 0)), 'число не целое или меньше 1');
  assert.equal(why(solo(), build('carrack', 1.5)), 'число не целое или меньше 1');
  assert.equal(why(solo(), build('carrack', 3)), 'не хватает материалов');
  assert.equal(why(staff(solo(), { peasant: 1 }), build('carrack', 2)), 'не хватает крестьян');
  assert.equal(why(solo(), build('carrack', 2)), 'принят');
});

test('Щ4: новый корабль появляется дома в фазе production, возит со следующего хода', () => {
  const game = solo();
  const next = turn(game, [build('carrack')]);
  assert.deepEqual(nav(next).ships.at(-1), { id: 'portugal-carrack-3', owner: P, kind: 'carrack', damage: 0, points: 0 });
  assert.deepEqual(resolveTurn(game, [build('carrack')]).events.filter((e) => e.type === 'navy/built').map((e) => e.data), [{ power: P, ship: 'portugal-carrack-3', kind: 'carrack' }]);
  assert.deepEqual([said<Holds>(game, 'navy/holds', [build('carrack')])[0]!.holds, said<Holds>(next, 'navy/holds')[0]!.holds], [6, 9]);
});

test('Щ5: строить можно любой открытый вид, старые не закрываются', () => {
  const rich = (known: TechId[]): Game => stocked(hulls(...known), { [P]: { lumber: 99, castIron: 99, cloth: 99, bronze: 99, steel: 99, coal: 99 } });
  const open = (game: Game): ShipKind[] => SHIP_KINDS.filter((kind) => validate(game, build(kind)).ok);
  assert.deepEqual(open(rich([])), ['carrack']);
  assert.deepEqual(open(rich(['superiorHullDesign'])), ['carrack', 'fluyte']);
  assert.deepEqual(open(rich(TECH_IDS.filter((id) => TECHS[id].ship))), SHIP_KINDS);
});

test('Щ49: каракка открыта сразу, каждый остальной вид — своей наукой', () => {
  assert.equal(shipOpen(tec(solo()), P, 'carrack'), true);
  const opening = TECH_IDS.filter((id) => TECHS[id].ship);
  assert.deepEqual(opening.map((id) => TECHS[id].ship), ['fluyte', 'sloop', 'galleon', 'trader', 'indiaman', 'frigate', 'shipOfTheLine', 'clipper', 'raider', 'steamship', 'ironclad']);
  for (const id of opening) {
    const kind = TECHS[id].ship!;
    assert.equal(shipOpen(tec(hulls()), P, kind), false, kind);
    assert.equal(shipOpen(tec(hulls(id)), P, kind), true, kind);
  }
});

test('раздел 8: 13 корабельных наук, сумма ярусов 49, цена $9 800; предшественники и ярусы по таблице', () => {
  const naval = TECH_IDS.slice(TECH_IDS.indexOf('superiorHullDesign')).filter((id) => !isNewWorldTech(id));
  assert.equal(naval.length, 13);
  assert.equal(naval.reduce((sum, id) => sum + TECHS[id].tier, 0), 49);
  assert.equal(naval.reduce((sum, id) => sum + TECHS[id].price, 0), 9_800);
  assert.deepEqual(naval.map((id) => TECHS[id].tier), [1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6]);
  assert.deepEqual(TECHS.largeHulls.needs, ['windSawMill', 'navigation', 'convoying']);
  assert.deepEqual(TECHS.privateeringCompanies.needs, ['navigation', 'diplomaticExpertise']);
  assert.deepEqual(TECHS.riverboats.needs, ['earlySteamEngine']); // «промысел мехов» — только с Новым Светом (Й49)
  assert.deepEqual(TECHS.advancedIronWorking.needs, ['shipOfTheLine', 'industrialFunding', 'paddlewheels']);
  assert.equal(TECHS.privateeringCompanies.ship, undefined); // корабля не открывает, поднимает улов (Щ50)
});

/** Столица в горах, без рыбы и земли: вся еда — со склада. Корабли Португалии с таким уроном. */
const INLAND = { politics: { powers: { portugal: { provinces: [1, 2, 3, 4, 5], capital: [7, 6] } } } };
function afloat(damage: number[], food: object, peasant = 0, extra: object = {}): Game {
  const game = staff(solo({ ...INLAND, stock: { start: food }, ...extra }), { peasant });
  const ships = damage.map((d, i) => ({ id: `portugal-carrack-${i + 1}`, owner: P, kind: 'carrack', damage: d, points: 0 }));
  return patch(patch(game, 'civilians', { ...civ(game), levels: {} }), 'navy', { ships });
}
const damage = (game: Game): number[] => nav(game).ships.map((s) => s.damage);

test('Щ6: корабль съедает 1 еду за ход, после рабочих, раньше полков, и ту, которой больше', () => {
  const regiment = { id: 'portugal-levies-1', owner: P, kind: 'levies', province: 1, losses: 0, points: 0 };
  const start = patch(afloat([0, 0], { grain: 5, meat: 4 }, 2), 'army', { regiments: [regiment] });
  const { game, events } = resolveTurn(start, []);
  assert.deepEqual(events.filter((e) => e.type === 'industry/fed').map((e) => (e.data as { eaten: object }).eaten), [{ grain: 2 }]); // рабочие: зерна 5 против 4
  assert.deepEqual(saidIn(events, 'navy/fed'), [{ power: P, eaten: { meat: 1, grain: 1 }, hungry: 0 }]);
  assert.deepEqual(saidIn(events, 'army/fed'), [{ power: P, eaten: { meat: 1 }, hungry: 0 }]); // полку досталось то, что осталось
  assert.deepEqual([shelf(game).grain, shelf(game).meat], [2, 2]);
  // Еды только на рабочих: они сыты, корабли и полк голодны.
  const poor = resolveTurn(patch(afloat([0, 0], { grain: 2 }, 2), 'army', { regiments: [regiment] }), []);
  assert.equal((poor.events.find((e) => e.type === 'industry/fed')!.data as { died: number }).died, 0);
  assert.deepEqual(saidIn(poor.events, 'navy/fed'), [{ power: P, eaten: {}, hungry: 2 }]);
  assert.deepEqual(saidIn(poor.events, 'army/fed'), [{ power: P, eaten: {}, hungry: 1 }]);
  // Еды на корабль, а на полк не хватает: корабли едят первыми.
  const short = resolveTurn(patch(afloat([0, 0], { grain: 2 }), 'army', { regiments: [regiment] }), []);
  assert.deepEqual([saidIn(short.events, 'navy/fed')[0]!.hungry, saidIn(short.events, 'army/fed')[0]!.hungry], [0, 1]);
});

test('Ш16: отложенный корабль уступает еду полку, а при достатке ест', () => {
  const regiment = { id: 'portugal-levies-1', owner: P, kind: 'levies', province: 1, losses: 0, points: 0 };
  const ration = { power: P, order: 'ration', last: ['portugal-carrack-1'] };
  const after = (grain: number) => resolveTurn(patch(afloat([0, 0], { grain }), 'army', { regiments: [regiment] }), [ration]).events;
  assert.deepEqual([saidIn(after(2), 'navy/fed')[0]!.hungry, saidIn(after(2), 'army/fed')[0]!.hungry], [1, 0]);
  assert.deepEqual([saidIn(after(3), 'navy/fed')[0]!.hungry, saidIn(after(3), 'army/fed')[0]!.hungry], [0, 0]);
});

test('Щ7: корабль без еды получает 15 урона; на 100 корабля нет', () => {
  const { game, events } = resolveTurn(afloat([0, 84, 85, 90], {}), []);
  assert.deepEqual(damage(game), [15, 99]);
  assert.deepEqual(saidIn(events, 'navy/lost'), [
    { power: P, ship: 'portugal-carrack-3', reason: 'голод' },
    { power: P, ship: 'portugal-carrack-4', reason: 'голод' },
  ]);
  // Новый корабль без еды живёт семь ходов.
  let ship = afloat([0], {});
  const seen: number[][] = [];
  for (let i = 0; i < 7; i++) seen.push(damage((ship = resolveTurn(ship, []).game)));
  assert.deepEqual(seen, [[15], [30], [45], [60], [75], [90], []]);
  assert.equal(holdsOf(nav(ship), P), 0); // без кораблей нет и трюмов
});

test('Щ8: сытый корабль чинит 10 урона, голодный — нет', () => {
  assert.deepEqual(damage(resolveTurn(afloat([0, 4, 10, 60], { grain: 10 }), []).game), [0, 0, 0, 50]);
  // Еды на одного: первый по постройке поел, второй получил урон.
  assert.deepEqual(damage(resolveTurn(afloat([60, 60], { grain: 1 }), []).game), [50, 75]);
});

test('Щ11: корабли павшей державы исчезают', () => {
  const archers: Parameters<typeof front>[0] = (['squires', 'squires', 'squires', 'culverin', 'culverin'] as const).map((kind) => ['portugal', kind, 1]);
  const start = stocked(front(archers), { france: { lumber: 10, castIron: 10, cloth: 4 } });
  assert.deepEqual(nav(start).ships.map((s) => s.owner), ['portugal', 'portugal', 'spain', 'spain', 'france', 'france']);
  // Португалия берёт столицу Франции; приказ Франции на корабль в этот же ход оплачен раньше, но корабля не будет.
  const fall = step(start, [hit(5, ...[1, 2, 3].map((n) => `portugal-squires-${n}`), 'portugal-culverin-1', 'portugal-culverin-2'), { power: 'france', order: 'build', kind: 'carrack', count: 1 }]);
  assert.deepEqual(saidIn(fall.events, 'politics/fallen').map((f) => f.country), ['france']);
  assert.deepEqual(nav(fall.game).ships.map((s) => s.owner), ['portugal', 'portugal', 'spain', 'spain']);
  assert.deepEqual(saidIn(fall.events, 'navy/orderDropped').map((d) => d.reason), ['держава пала']);
  assert.deepEqual(saidIn(fall.events, 'navy/fed').map((d) => d.power), ['portugal', 'spain']); // павшая не ест
});

const refit = (ships: string[], kind: string, power = P): Order => ({ power, order: 'refit', ships, kind });
const C1 = 'portugal-carrack-1';
const C2 = 'portugal-carrack-2';

test('Щ9: каракку можно переделать в открытый вид того же рода ниже в таблице; цена нового вида, крестьянин не нужен, урон и очки остаются', () => {
  const start = patch(hulls('superiorHullDesign', 'largeHulls'), 'navy', {
    ships: [
      { id: C1, owner: P, kind: 'carrack', damage: 30, points: 7 },
      { id: C2, owner: P, kind: 'carrack', damage: 0, points: 0 },
    ],
  });
  const game = staff(stocked(start, { [P]: { grain: 99, lumber: 99, castIron: 99, cloth: 99 } }), { peasant: 0 }); // крестьян нет: корабль достаётся без них
  assert.equal(why(game, refit([C1], 'fluyte')), 'принят');
  const { game: next, events } = resolveTurn(game, [refit([C1], 'fluyte')]);
  assert.deepEqual(nav(next).ships[0], { id: C1, owner: P, kind: 'fluyte', damage: 20, points: 7 }); // 30 − 10 за еду в этом же ходу
  assert.deepEqual(saidIn(events, 'navy/refitted'), [{ power: P, ship: C1, from: 'carrack', kind: 'fluyte' }]);
  const before = resolveTurn(game, []).game;
  assert.deepEqual(['lumber', 'castIron', 'cloth'].map((g) => shelf(before)[g as 'lumber'] - shelf(next)[g as 'lumber']), [7, 2, 2]);
  assert.equal(ind(before).workers[P]!.peasant.total, ind(next).workers[P]!.peasant.total);
  // До production корабль возит трюмы прежнего вида: в этот ход их ещё 6, со следующего 7.
  assert.deepEqual([saidIn(events, 'navy/holds')[0]!.holds, said<Holds>(next, 'navy/holds')[0]!.holds], [6, 7]);
  // Два корабля сразу: цена за каждый.
  const both = resolveTurn(game, [refit([C1, C2], 'fluyte')]);
  assert.deepEqual(nav(both.game).ships.map((s) => s.kind), ['fluyte', 'fluyte']);
  assert.equal(shelf(before).lumber - shelf(both.game).lumber, 14);
});

test('Щ9: проверка приказа — вид, род, наука, материалы; второй приказ на тот же корабль падает целиком', () => {
  const game = hulls('superiorHullDesign', 'navigation');
  assert.equal(why(game, refit([C1], 'raft')), 'нет такого вида корабля');
  assert.equal(why(game, refit([], 'fluyte')), 'нет кораблей');
  assert.equal(why(game, refit([C1, C1], 'fluyte')), 'корабль назван дважды');
  assert.equal(why(game, refit(['portugal-carrack-9'], 'fluyte')), 'нет такого корабля');
  assert.equal(why(duo(), refit(['spain-carrack-1'], 'fluyte', P)), 'нет такого корабля'); // чужой
  assert.equal(why(game, refit([C1], 'sloop')), 'корабль нельзя переделать в этот вид'); // другой род
  assert.equal(why(game, refit([C1], 'carrack')), 'корабль нельзя переделать в этот вид'); // не ниже в таблице
  assert.equal(why(solo(), refit([C1], 'fluyte')), 'нужна наука');
  assert.equal(why(stocked(game, { [P]: { lumber: 6 } }), refit([C1], 'fluyte')), 'не хватает материалов');
  // Первый приказ платит, второй на тот же корабль не просит ничего и падает.
  const clash = resolveTurn(stocked(game, { [P]: { lumber: 14, castIron: 4, cloth: 4 } }), [refit([C1], 'fluyte'), refit([C1, C2], 'fluyte')]);
  assert.equal(shelf(clash.game).lumber, 7); // второй приказ ничего не заплатил
  assert.deepEqual(saidIn(clash.events, 'navy/refitted').map((r) => r.ship), [C1]);
  assert.deepEqual(saidIn(clash.events, 'navy/orderDropped').map((d) => d.reason), ['корабль уже в другом приказе']);
  assert.deepEqual(nav(clash.game).ships.map((s) => s.kind), ['fluyte', 'carrack']);
});

test('приёмка 8а: партия на portugal.json в 20 ходов строит корабль, трюмов становится больше; сохранение после каждого хода ничего не меняет', () => {
  const plan = (game: Game, i: number): Order[] => (i === 3 ? [build('carrack')] : i === 9 ? [build('carrack')] : []);
  const run = (reload: boolean): Game => {
    let game = stocked(solo(), { [P]: { grain: 99, lumber: 99, castIron: 99, cloth: 99 } });
    for (let i = 0; i < 20; i++) {
      game = resolveTurn(game, plan(game, i)).game;
      if (reload) game = loadGame(saveGame(game));
    }
    return game;
  };
  const straight = run(false);
  assert.equal(holdsOf(nav(straight), P), 12); // шесть стартовых трюмов и две новые каракки
  assert.deepEqual(nav(straight).ships.map((s) => s.id), ['portugal-carrack-1', 'portugal-carrack-2', 'portugal-carrack-3', 'portugal-carrack-4']);
  assert.equal(saveGame(run(true)), saveGame(straight));
});

test('Щ52: распущенный корабль этот ход ещё возит и уходит в production без возврата; второй приказ на него отпадает', () => {
  const scrap = (...ships: string[]): Order => ({ power: P, order: 'scrap', ships });
  const game = hulls('superiorHullDesign');
  const { game: next, events } = resolveTurn(game, [scrap(C1)]);
  assert.deepEqual(nav(next).ships.map((s) => s.id), [C2]);
  assert.deepEqual(saidIn(events, 'navy/disbanded'), [{ power: P, ship: C1 }]);
  assert.deepEqual([saidIn(events, 'navy/holds')[0].holds, holdsOf(nav(next), P)], [6, 3]);
  assert.equal(saidIn(events, 'navy/lost').length, 0);
  assert.deepEqual([why(game, scrap()), why(game, scrap(C1, C1)), why(duo(), scrap('spain-carrack-1'))], ['нет кораблей', 'корабль назван дважды', 'нет такого корабля']);
  assert.deepEqual(saidIn(resolveTurn(stocked(game, { [P]: { lumber: 99, castIron: 99, cloth: 99 } }), [refit([C1], 'fluyte'), scrap(C1)]).events, 'navy/disbanded'), []);
});
