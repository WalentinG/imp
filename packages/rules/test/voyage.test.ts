// Переходы и задания: правила Щ13, Щ18–Щ22 свода «Флот», по одному тесту на правило. Часть 8б, пункт 2.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zoneCell } from '../src/board/index.ts';
import { validate, type Game, type Order } from '../src/index.ts';
import { holdsOf, type Holds, type Sailed, type Ship } from '../src/modules/navy/api.ts';
import { capitalOf } from '../src/modules/politics/api.ts';
import { nav, patch, pol, shelf, stocked, turn } from './helpers.ts';
import { said, step, warring } from './lands.ts';
import { sea } from './sea.ts';

const E = 'england';
const F = 'france';
/** `[x, y]` первой клетки зоны — туда плывут. */
const water = (game: Game, zone: number): [number, number] => {
  const cell = game.board.cells[zoneCell(game.board, zone)]!;
  return [cell.x, cell.y];
};
const port = (game: Game, power: string): [number, number] => {
  const cell = game.board.cells[capitalOf(pol(game), power)]!;
  return [cell.x, cell.y];
};
const sail = (game: Game, ships: string[], to: number | 'home', power = E): Order => ({ power, order: 'sail', ships, to: to === 'home' ? 'home' : water(game, to) });
const mission = (ships: string[], kind: string, more: object = {}, power = E): Order => ({ power, order: 'mission', ships, kind, ...more });
const why = (game: Game, order: Order): string => {
  const verdict = validate(game, order);
  return verdict.ok ? 'принят' : verdict.reason;
};
const E1 = 'england-carrack-1';
const E2 = 'england-carrack-2';
/** Корабли в море: `afloat(game, { [E1]: 2 })` — первая каракка в зоне 2 на стоянке; вместо числа можно дать часть корабля. */
const afloat = (game: Game, where: Record<string, number | Partial<Ship>>): Game =>
  patch(game, 'navy', { ships: nav(game).ships.map((s) => (s.id in where ? { ...s, ...(typeof where[s.id] === 'number' ? { at: where[s.id], mission: { kind: 'anchor', courage: 'normal' } } : (where[s.id] as object)) } : s)) });
const ships = (game: Game, power = E): Ship[] => nav(game).ships.filter((s) => s.owner === power);
const holds = (game: Game, orders: Order[] = [], power = E): number => said(step(game, orders).events, 'navy/holds').find((h: Holds) => h.power === power).holds;

test('Щ13: кому велено выйти в море, тот в этот ход уже не возит; вернувшийся возит со следующего хода', () => {
  const game = sea();
  assert.equal(holds(game), 6);
  assert.equal(holds(game, [sail(game, [E1], 1)]), 3);
  assert.equal(holds(game, [sail(game, [E1, E2], 1)]), 0);
  assert.equal(holdsOf(nav(game), E, new Set([E1])), 3);
  const next = turn(game, [sail(game, [E1], 1)]);
  assert.equal(holds(next), 3); // каракка в море не возит
  // Идёт домой: в этот ход ещё не возит, со следующего — возит.
  assert.equal(holds(next, [sail(next, [E1], 'home')]), 3);
  assert.equal(holds(turn(next, [sail(next, [E1], 'home')])), 6);
  // Приказ, который не состоится, трюмов не отнимает: первый действует, второй отброшен.
  assert.equal(holds(game, [sail(game, [E1], 1), sail(game, [E1, E2], 1)]), 3);
});

test('Щ18: флот проходит не больше зон, чем ход самого медленного; выйти из порта и войти в порт — тоже шаг', () => {
  const game = sea();
  // Каракка ходит на 3: из дома в свою зону 1 шаг, в зону 3 — три шага, в зону 4 — четыре.
  assert.equal(why(game, sail(game, [E1], 1)), 'принят');
  assert.equal(why(game, sail(game, [E1], 3)), 'принят');
  assert.equal(why(game, sail(game, [E1], 4)), 'не доплыть');
  // Из моря домой: шаг до зоны порта и ещё шаг в порт.
  const out = afloat(game, { [E1]: 3 });
  assert.equal(why(out, sail(out, [E1], 'home')), 'принят'); // 3 → 2 → 1 → дом
  assert.equal(why(afloat(game, { [E1]: 4 }), sail(game, [E1], 'home')), 'не доплыть');
  assert.equal(why(out, sail(out, [E1], 6)), 'принят'); // 3 → 4 → 5 → 6
  // Скорость флота — самого медленного: флейт ходит на 2.
  const mixed = patch(game, 'navy', { ships: [{ id: 'england-fluyte-1', owner: E, kind: 'fluyte', damage: 0, points: 0 }, ...nav(game).ships.filter((s) => s.id === E1)] });
  assert.equal(why(mixed, sail(mixed, ['england-fluyte-1', E1], 2)), 'принят');
  assert.equal(why(mixed, sail(mixed, ['england-fluyte-1', E1], 3)), 'не доплыть');
  assert.equal(why(mixed, sail(mixed, [E1], 3)), 'принят');
  // Результат: корабль в нужной зоне, событие со всеми кораблями и местами.
  const moved = step(game, [sail(game, [E1, E2], 3)]);
  assert.deepEqual(ships(moved.game).map((s) => s.at), [3, 3]);
  assert.deepEqual(said(moved.events, 'navy/sailed'), [{ power: E, ships: [E1, E2], from: 'home', to: 3 } satisfies Sailed]);
  const back = step(moved.game, [sail(moved.game, [E1], 'home')]);
  assert.deepEqual(ships(back.game).map((s) => s.at), [undefined, 3]);
  assert.deepEqual(said(back.events, 'navy/sailed'), [{ power: E, ships: [E1], from: 3, to: 'home' } satisfies Sailed]);
});

test('Щ18: приказ `sail` — отказы: корабли, место, море, цель, дальность', () => {
  const game = afloat(sea(), { [E2]: 2 });
  assert.equal(why(game, sail(game, [], 1)), 'нет кораблей');
  assert.equal(why(game, sail(game, [E1, E1], 1)), 'корабль назван дважды');
  assert.equal(why(game, sail(game, ['england-carrack-9'], 1)), 'нет такого корабля');
  assert.equal(why(game, sail(game, ['france-carrack-1'], 1)), 'нет такого корабля'); // чужой
  assert.equal(why(game, sail(game, [E1, E2], 1)), 'корабли не в одном месте'); // один дома, другой в море
  assert.equal(why(game, { power: E, order: 'sail', ships: [E1], to: [4, 4] }), 'это не море'); // клетка суши
  assert.equal(why(game, { power: E, order: 'sail', ships: [E1], to: 7 }), 'это не море');
  assert.equal(why(game, sail(game, [E2], 2)), 'корабли уже там');
  assert.equal(why(game, sail(game, [E1], 'home')), 'корабли уже там');
  assert.equal(why(game, sail(game, [E1], 5)), 'не доплыть');
});

test('Щ19: за ход корабль либо идёт, либо выполняет задание, либо переделывается; из двух приказов действует первый', () => {
  const game = afloat(sea(), { [E1]: 1 });
  // Идёт и получает задание: действует переход, задание отброшено целиком.
  const both = step(game, [sail(game, [E1], 2), mission([E1], 'patrol')]);
  assert.deepEqual([ships(both.game)[0]!.at, ships(both.game)[0]!.mission?.kind], [2, 'anchor']);
  assert.deepEqual(said(both.events, 'navy/orderDropped').map((d) => d.reason), ['корабль уже в другом приказе']);
  // Наоборот: задание первое, переход отброшен.
  const first = step(game, [mission([E1], 'patrol'), sail(game, [E1], 2)]);
  assert.deepEqual([ships(first.game)[0]!.at, ships(first.game)[0]!.mission?.kind], [1, 'patrol']);
  // Приказ на двух кораблях, из которых один занят, падает целиком.
  const wide = step(sea(), [sail(sea(), [E1], 1), sail(sea(), [E1, E2], 2)]);
  assert.deepEqual(ships(wide.game).map((s) => s.at), [1, undefined]);
  // Переделка тоже занимает корабль: она первая — переход не состоится и ничего не платит; она вторая — не платит она.
  const rich = stocked(sea({ technology: { known: ['superiorHullDesign'] } }), { [E]: { lumber: 99, castIron: 99, cloth: 99 } });
  const refit = (): Order => ({ power: E, order: 'refit', ships: [E1], kind: 'fluyte' });
  const refitFirst = step(rich, [refit(), sail(rich, [E1], 1)]);
  assert.deepEqual([ships(refitFirst.game)[0]!.kind, ships(refitFirst.game)[0]!.at], ['fluyte', undefined]);
  const sailFirst = step(rich, [sail(rich, [E1], 1), refit()]);
  assert.deepEqual([ships(sailFirst.game)[0]!.kind, ships(sailFirst.game)[0]!.at], ['carrack', 1]);
  assert.equal(shelf(sailFirst.game, E).lumber, shelf(step(rich, [sail(rich, [E1], 1)]).game, E).lumber); // переделку никто не оплатил
  assert.deepEqual(said(sailFirst.events, 'navy/orderDropped').map((d) => d.reason), ['корабль уже в другом приказе']);
});

test('Щ20: задание держится, пока его не сменят; переход его снимает', () => {
  let game = afloat(sea(), { [E1]: 1 });
  game = turn(game, [mission([E1], 'patrol', { courage: 'bold' })]);
  assert.deepEqual(ships(game)[0]!.mission, { kind: 'patrol', courage: 'bold' });
  game = turn(game); // ход без приказов
  assert.deepEqual(ships(game)[0]!.mission, { kind: 'patrol', courage: 'bold' });
  game = turn(game, [mission([E1], 'anchor')]); // смена; смелость по умолчанию — обычная
  assert.deepEqual(ships(game)[0]!.mission, { kind: 'anchor', courage: 'normal' });
  game = turn(game, [mission([E1], 'patrol', { courage: 'careful' })]);
  game = turn(game, [sail(game, [E1], 2)]);
  assert.deepEqual(ships(game)[0]!.mission, { kind: 'anchor', courage: 'normal' }); // переход снял дозор вместе со смелостью
});

test('Щ20: задание против того, с кем войны больше нет, становится стоянкой', () => {
  const war = warring(sea(), [E, F]);
  const base = afloat(war, { [E1]: 2, [E2]: 2 });
  const blockading = turn(base, [mission([E1], 'blockade', { port: port(war, F), courage: 'careful' }), mission([E2], 'landing', { to: 2 })]);
  assert.deepEqual(ships(blockading).map((s) => s.mission), [{ kind: 'blockade', courage: 'careful', port: capitalOf(pol(war), F) }, { kind: 'landing', courage: 'normal', to: 2 }]);
  // Мир заключён: ни блокады, ни высадки.
  assert.deepEqual(ships(turn(patch(blockading, 'diplomacy', { ...(blockading.state.modules.diplomacy as object), wars: [] }))).map((s) => s.mission), [{ kind: 'anchor', courage: 'careful' }, { kind: 'anchor', courage: 'normal' }]);
  // Область, которую держава сама взяла, больше не цель высадки.
  const mine = patch(blockading, 'politics', { ...pol(blockading), owners: { ...pol(blockading).owners, 2: E } });
  assert.deepEqual(ships(turn(mine))[1]!.mission, { kind: 'anchor', courage: 'normal' });
  // Ничья область остаётся целью.
  const nobody = patch(blockading, 'politics', { ...pol(blockading), owners: Object.fromEntries(Object.entries(pol(blockading).owners).filter(([province]) => province !== '2')) });
  assert.equal(ships(turn(nobody))[1]!.mission?.kind, 'landing');
});

test('Щ21: заданий четыре; блокаде нужен порт врага у этой зоны, высадке — область с берегом у этой зоны', () => {
  const war = afloat(warring(sea(), [E, F]), { [E1]: 2, [E2]: 2 });
  for (const kind of ['anchor', 'patrol']) assert.equal(why(war, mission([E1], kind)), 'принят');
  assert.equal(why(war, mission([E1], 'convoy')), 'нет такого задания');
  assert.equal(why(war, mission([E1], 'patrol', { courage: 'brave' })), 'нет такой смелости');
  assert.equal(why(war, mission([E1], 'patrol', { courage: 'careful' })), 'принят');
  assert.equal(why(war, mission([E1], 'blockade', { port: port(war, F) })), 'принят');
  assert.equal(why(war, mission([E1], 'blockade')), 'здесь нет порта');
  assert.equal(why(war, mission([E1], 'blockade', { port: [0, 4] })), 'здесь нет порта');
  assert.equal(why(war, mission([E1], 'blockade', { port: port(war, E) })), 'порт не у этой зоны'); // порт Англии выходит в зону 1
  assert.equal(why(afloat(war, { [E1]: 1 }), mission([E1], 'blockade', { port: port(war, E) })), 'порт не врага-державы'); // свой
  assert.equal(why(afloat(warring(sea(), [E, 'holland']), { [E1]: 2 }), mission([E1], 'blockade', { port: port(war, F) })), 'войны с france нет');
  assert.equal(why(war, mission([E1], 'landing', { to: 2 })), 'принят');
  assert.equal(why(war, mission([E1], 'landing', { to: 40 })), 'нет такой области');
  assert.equal(why(war, mission([E1], 'landing', { to: 3 })), 'берег не у этой зоны'); // область 3 — Голландия, её берег у зоны 3
  assert.equal(why(afloat(war, { [E1]: 1 }), mission([E1], 'landing', { to: 1 })), 'область своя');
  assert.equal(why(afloat(sea(), { [E1]: 2 }), mission([E1], 'landing', { to: 2 })), 'войны с france нет');
});

test('Щ21, Щ22: приказ `mission` — отказы по кораблям; домашнему флоту заданий не дают', () => {
  const game = afloat(sea(), { [E1]: 2 });
  assert.equal(why(game, mission([], 'patrol')), 'нет кораблей');
  assert.equal(why(game, mission([E1, E1], 'patrol')), 'корабль назван дважды');
  assert.equal(why(game, mission(['england-carrack-9'], 'patrol')), 'нет такого корабля');
  assert.equal(why(game, mission([E2], 'patrol')), 'корабль дома'); // Щ22
  assert.equal(why(game, mission([E1, E2], 'patrol')), 'корабль дома');
  const two = afloat(sea(), { [E1]: 2, [E2]: 3 });
  assert.equal(why(two, mission([E1, E2], 'patrol')), 'корабли не в одном месте');
  assert.equal(why(afloat(sea(), { [E1]: 2, [E2]: 2 }), mission([E1, E2], 'patrol')), 'принят');
});
