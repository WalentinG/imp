// Города: правила Ж8–Ж14 свода «Железные дороги и города», по одному тесту на правило.
// Карта Португалии: Порту (5,1) — город области 2, Алекс (9,4) — области 3, столица — Лиссабон (4,4).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RECIPES, TOWN_RECIPES, type Ore } from '../src/content/index.ts';
import { applyChanges, boardChanges, resolveTurn, validate, viewFor, type Game, type Order } from '../src/index.ts';
import type { Booking, Shipment } from '../src/modules/transport/api.ts';
import { BUILDER, at, built, civ, cmd, duo, patch, pol, shelf, solo, studying, turn } from './helpers.ts';

const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
type Section = [number, number, number, number];
const ROAD: Section[] = [[4, 4, 4, 3], [4, 3, 5, 2], [5, 2, 5, 1]];
const UPGRADE = cmd('town', BUILDER);
const KNOWN = ['nationalBureaucracy'];

/** Строитель стоит на клетке (x,y); дорога до Порту готова, досок и чугуна по 20. */
function mason(x = 5, y = 1, { known = KNOWN, roads = ROAD, ports = [] as [number, number][], start = { lumber: 20, castIron: 20 } as object } = {}): Game {
  const game = built(solo({ technology: { known }, stock: { start } }), { roads, ports });
  const state = structuredClone(civ(game));
  const cell = at(game, x, y);
  state.units = state.units.filter((u) => u.cell !== cell || u.id === BUILDER);
  state.units.find((u) => u.id === BUILDER)!.cell = cell;
  return patch(game, 'civilians', state);
}

test('Ж8: после «национальной бюрократии» строитель улучшает город, на клетке которого стоит; один раз и не столицу', () => {
  assert.equal(reason(mason(5, 1, { known: ['printingPress', 'moneyLending'] }), UPGRADE), 'нужна наука');
  assert.equal(reason(mason(5, 2), UPGRADE), 'не город');
  assert.equal(reason(mason(4, 4), UPGRADE), 'столица');
  assert.equal(reason(mason(), cmd('town', 'portugal-explorer-1')), 'это делает строитель');
  const game = mason();
  const taken = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 2: 'spain' } });
  assert.equal(reason(taken, UPGRADE), 'чужая клетка');
  // Столица — по владельцам партии, а не по карте: Алекс у Испании — столица.
  const spain = studying(duo(), { known: ['nationalBureaucracy'] }, 'spain');
  const state = structuredClone(civ(spain));
  const alex = at(spain, 9, 4);
  state.units = state.units.filter((u) => u.cell !== alex || u.id === 'spain-builder-1');
  state.units.find((u) => u.id === 'spain-builder-1')!.cell = alex;
  assert.equal(reason(patch(spain, 'civilians', state), { power: 'spain', order: 'town', unit: 'spain-builder-1' }), 'столица');
  const done = turn(turn(turn(game, [UPGRADE])));
  assert.deepEqual(civ(done).towns, [at(game, 5, 1)]);
  assert.equal(reason(done, UPGRADE), 'город уже улучшен');
});

test('Ж9: город должен быть связан со столицей; годится и порт', () => {
  assert.equal(reason(mason(), UPGRADE), null);
  assert.equal(reason(mason(5, 1, { roads: ROAD.slice(1) }), UPGRADE), 'город не связан со столицей');
  assert.equal(reason(mason(5, 1, { roads: ROAD.slice(0, 2) }), UPGRADE), null); // дорога в соседней клетке (5,2)
  assert.equal(reason(mason(5, 1, { roads: [], ports: [[4, 1]] }), UPGRADE), null); // порт по соседству
});

test('Ж10: улучшение стоит 8 досок и 8 чугуна и идёт 3 хода', () => {
  for (const start of [{ lumber: 7, castIron: 8 }, { lumber: 8, castIron: 7 }]) assert.equal(reason(mason(5, 1, { start }), UPGRADE), 'не хватает материалов');
  let game = mason();
  const left: number[] = [];
  const upgraded: number[] = [];
  for (let n = 1; n <= 3; n++) {
    const result = resolveTurn(game, n === 1 ? [UPGRADE] : []);
    game = result.game;
    left.push(civ(game).works[0]?.turnsLeft ?? 0);
    for (const e of result.events) if (e.type === 'civilians/townUpgraded') upgraded.push(n);
    if (n === 1) assert.equal(reason(game, cmd('move', BUILDER, 5, 3)), 'отряд занят работой');
  }
  assert.deepEqual([left, upgraded], [[2, 1, 0], [3]]);
  assert.deepEqual([shelf(game).lumber, shelf(game).castIron], [12, 12]);
});

/** Улучшенный город (по умолчанию Порту); ores — руда и уровень её клетки, прочее — как у built. */
interface Land { town?: [number, number]; levels?: [number, number, number][]; ores?: [number, number, Ore, number][]; roads?: Section[]; rails?: Section[]; ports?: [number, number][]; known?: string[]; holds?: number }
function city({ town = [5, 1], levels = [], ores = [], roads = ROAD, rails = [], ports = [], known = [], holds = 6 }: Land): Game {
  const game = built(solo({ technology: { known }, transport: { holds } }), { levels: [...levels, ...ores.map(([x, y, , level]): [number, number, number] => [x, y, level])], roads, rails, ports });
  const state = structuredClone(civ(game));
  state.towns = [at(game, ...town)];
  for (const [x, y, ore] of ores) state.deposits[at(game, x, y)] = ore;
  return patch(game, 'civilians', state);
}
const shipped = (game: Game): Shipment => resolveTurn(game, []).events.find((e) => e.type === 'transport/shipped')!.data as Shipment;
/** Материалы в грузе по суше, в порядке товаров. */
const materials = ({ byLand }: Shipment): Record<string, number> =>
  Object.fromEntries(Object.entries(byLand).filter(([good]) => TOWN_RECIPES.some((id) => RECIPES[id].output === good)));
const forest = (level: number): [number, number, number][] => [[4, 1, level], [4, 2, level], [5, 2, level]];

test('Ж11: город даёт 1 материал за 4 единицы ресурса области; ресурсы не тратятся, труд не нужен, остаток пропадает', () => {
  const yields = (land: Land): [number, number] => {
    const { byLand } = shipped(city(land));
    return [byLand.timber ?? 0, byLand.lumber ?? 0];
  };
  // Пример раздела 2: три лесные клетки, три ступени.
  assert.deepEqual(yields({ levels: forest(1) }), [3, 0]);
  assert.deepEqual(yields({ levels: forest(2), known: ['roadConstruction'] }), [6, 1]);
  assert.deepEqual(yields({ levels: forest(4), rails: [[4, 3, 5, 2]] }), [12, 3]);
  // Не улучшен — не даёт, захвачен — прежнему владельцу тоже.
  const game = city({ levels: forest(4), rails: ROAD });
  assert.equal(shipped(patch(game, 'civilians', { ...civ(game), towns: [] })).byLand.lumber, undefined);
  assert.equal(shipped(patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 2: 'spain' } })).byLand.lumber, undefined);
  // Новому владельцу захваченный город работает без всяких наук: у Испании порт (4,1) и город без дорог.
  const spain = built(duo({ transport: { holds: 40 } }), { levels: forest(4), ports: [[4, 1]] });
  const won = patch(patch(spain, 'civilians', { ...civ(spain), towns: [at(spain, 5, 1)] }), 'politics', { ...pol(spain), owners: { ...pol(spain).owners, 2: 'spain' } });
  const loads = resolveTurn(won, []).events.filter((e) => e.type === 'transport/shipped').map((e) => e.data as Shipment);
  assert.deepEqual(loads.map((d) => [d.power, d.byWater.lumber ?? 0]), [['portugal', 0], ['spain', 3]]);
  // Приход доступен на складе; трудом город не пользуется: рабочие те же.
  assert.equal(shelf(turn(game)).lumber - shelf(game).lumber, 3);
});

test('Ж12: считается то, что клетки области отдают с учётом уровня перевозки, до деления трюмов', () => {
  assert.equal(shipped(city({ levels: forest(4) })).byLand.lumber, undefined); // вырабатывают 12, дорога уносит 3
  // Порт (4,1) без дорог: 12 древесины ждут трюмов, трюм один, а досок город даёт три.
  const { byWater, lost } = shipped(city({ levels: forest(4), roads: [], ports: [[4, 1]], holds: 0 }));
  assert.deepEqual([byWater, lost.timber, lost.lumber], [{}, 12, 3]);
});

/** Улучшенный Алекс (9,4): рельсы от столицы идут через горы его области, руда лежит вдоль них. */
const LINE: Section[] = [[4, 4, 5, 4], [5, 4, 6, 4], [6, 4, 7, 4], [7, 4, 8, 4], [8, 4, 9, 4]];
const alex = (ores: Land['ores'], land: Land = {}): Game => city({ town: [9, 4], roads: LINE, rails: LINE, known: ['crucibleProcess'], ores, ...land });

test('Ж13: железо сначала в сталь, в чугун — что осталось; закрытый рецепт город не делает', () => {
  // Пример раздела 2: 7 железа и 5 угля.
  const seven: Land['ores'] = [[6, 4, 'iron', 4], [7, 4, 'iron', 3], [5, 5, 'coal', 4], [6, 5, 'coal', 1]];
  const { byLand } = shipped(alex(seven));
  assert.deepEqual([byLand.iron, byLand.coal], [7, 5]);
  assert.deepEqual(materials(shipped(alex(seven))), { steel: 2 });
  assert.deepEqual(materials(shipped(alex(seven, { known: [] }))), { castIron: 1 }); // сталь закрыта
  assert.deepEqual(materials(shipped(alex([[6, 4, 'iron', 4], [7, 4, 'iron', 4], [5, 5, 'coal', 2]]))), { castIron: 1, steel: 1 });
  // Бронза — 2 меди и 2 олова, ткань — 4 шерсти, доски — 4 древесины (Ж11); еда ничего не даёт.
  assert.deepEqual(materials(shipped(alex([[6, 4, 'copper', 4], [7, 4, 'tin', 3]], { levels: [[7, 3, 4], [5, 3, 4]] }))), { cloth: 1, bronze: 1 });
});

test('Ж14: из города уходит не больше уровня перевозки его клетки, всего, в порядке таблицы; из порта — трюмами', () => {
  // Город делает 4 стали и 2 ткани.
  const ores: Land['ores'] = [[6, 4, 'iron', 4], [7, 4, 'iron', 4], [5, 5, 'coal', 4], [6, 5, 'coal', 4]];
  const levels: Land['levels'] = [[7, 3, 4], [8, 4, 4]];
  const full = shipped(alex(ores, { levels }));
  assert.deepEqual([materials(full), full.lost], [{ steel: 4 }, { cloth: 2 }]);
  assert.equal(full.holdsUsed, 0);
  // Рельсы обрываются за клетку до города: руда и шерсть едут все, а из города — 1 материал по дороге.
  const short = shipped(alex(ores, { levels, rails: LINE.slice(0, 3) }));
  assert.deepEqual([materials(short), short.lost], [{ steel: 1 }, { cloth: 2, steel: 3 }]);
  // Порту: дорога уносит 1 доску, порт рядом — ещё 2; трюмы под них забронированы в фазе 0.
  const port = city({ levels: forest(4), ports: [[4, 1]], holds: 40 });
  const result = shipped(port);
  assert.deepEqual([result.byLand.lumber, result.byWater.lumber, result.byWater.timber], [1, 2, 9]);
  assert.equal(result.holdsUsed, 2 + 9 + result.byWater.fish!);
  assert.equal((resolveTurn(port, []).events.find((e) => e.type === 'transport/booked')!.data as Booking).holds, result.holdsUsed);
});

test('улучшенный город в снимке: upgraded у города, стройка town в works, операция town в changes', () => {
  const start = viewFor(mason(), 'portugal');
  const first = turn(mason(), [UPGRADE]);
  const during = viewFor(first, 'portugal');
  assert.deepEqual(during.works, [{ x: 5, y: 1, kind: 'town', turnsLeft: 2 }]);
  assert.ok(during.towns.every((t) => !('upgraded' in t)));
  const after = viewFor(turn(turn(first)), 'portugal');
  const oporto = { x: 5, y: 1, type: 'town', name: 'Oporto', province: 2, upgraded: true };
  assert.deepEqual(after.towns.find((t) => t.name === 'Oporto'), oporto);
  assert.deepEqual(boardChanges(during, after), [{ op: 'town', x: 5, y: 1, town: oporto }, { op: 'work', x: 5, y: 1, kind: 'town', turnsLeft: 0 }]);
  assert.deepEqual(applyChanges(start, [...boardChanges(start, during), ...boardChanges(during, after)]), after);
});
