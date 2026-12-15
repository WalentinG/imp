// Форты: правила Г25–Г27 свода «Армия и бой», по одному тесту на правило. Лиссабон (4,4) — столица, Порту (5,1) и Алекс (9,4) — города.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { ENGINEER, BUILDER, at, civ, cmd, duo, patch, shelf, solo, studying, turn } from './helpers.ts';
import { lands, said } from './lands.ts';

const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
const FORT = cmd('fort', ENGINEER);
const RICH = { stock: { start: { lumber: 20, bronze: 20, steel: 20, grain: 20 } } };
/** Партия, где форт Лиссабона такого уровня; без `known` наук нет. */
const walled = (level: number, known: string[] = [], modules: object = RICH): Game => {
  const game = solo({ ...modules, technology: { known } });
  return patch(game, 'civilians', { ...civ(game), forts: { ...civ(game).forts, [at(game, 4, 4)]: level } });
};

test('Г25: в начале партии форт уровня 1 стоит у каждого города на карте, и у столицы; вне города его не построить', () => {
  for (const game of [solo(), duo(), lands()]) assert.deepEqual(civ(game).forts, { [at(game, 4, 4)]: 1, [at(game, 5, 1)]: 1, [at(game, 9, 4)]: 1 });
  const field = turn(walled(1, ['mineEngineering']), [cmd('move', ENGINEER, 4, 3)]);
  assert.equal(reason(field, FORT), 'не город');
});

test('Г26: инженер в своём городе поднимает форт на уровень: 3 доски и 3 бронзы, потом 4 и 4, каждый за 2 хода', () => {
  const started = resolveTurn(walled(0), [FORT]);
  const lisbon = at(started.game, 4, 4);
  assert.equal(civ(started.game).forts[lisbon], 0);
  const first = resolveTurn(started.game, []);
  assert.equal(civ(first.game).forts[lisbon], 1);
  assert.deepEqual([shelf(first.game).lumber, shelf(first.game).bronze], [17, 17]);
  assert.deepEqual(said(first.events, 'civilians/fortBuilt'), [{ power: 'portugal', province: 1, cell: lisbon, level: 1 }]);

  const known = ['mineEngineering'];
  const begun = resolveTurn(walled(1, known), [FORT]);
  assert.equal(civ(begun.game).forts[lisbon], 1);
  assert.deepEqual([shelf(begun.game).lumber, shelf(begun.game).bronze], [16, 16]);
  assert.equal(reason(begun.game, FORT), 'отряд занят работой');
  const done = resolveTurn(begun.game, []);
  assert.equal(civ(done.game).forts[lisbon], 2);
  assert.deepEqual(said(done.events, 'civilians/fortBuilt'), [{ power: 'portugal', province: 1, cell: lisbon, level: 2 }]);

  assert.equal(reason(walled(1, known), cmd('fort', BUILDER)), 'это делает инженер');
  assert.equal(reason(walled(1, known, { stock: { start: { lumber: 4, bronze: 3 } } }), FORT), 'не хватает материалов');
  const game = studying(duo(RICH), { known: ['mineEngineering'] });
  const abroad = patch(game, 'civilians', { ...civ(game), units: civ(game).units.map((u) => (u.id === ENGINEER ? { ...u, cell: at(game, 9, 4) } : u)) });
  assert.equal(reason(abroad, FORT), 'чужая клетка');
});

test('Г27: форт уровня 2 открывает «горное дело»', () => {
  assert.equal(reason(walled(1), FORT), 'нужна наука');
  assert.equal(reason(walled(1, ['ironMining', 'sawMill']), FORT), 'нужна наука');
  assert.equal(reason(walled(1, ['mineEngineering']), FORT), null);
  assert.equal(reason(walled(0), FORT), null); // уровень 1 науки не требует
  assert.equal(reason(walled(2, ['mineEngineering']), FORT), 'нужна наука');
});

test('Г26, Г27: форт уровня 3 — 5 досок и 5 стали, 2 хода, по «современным фортам»; выше уровня нет', () => {
  const known = ['modernForts'];
  const begun = resolveTurn(walled(2, known), [FORT]);
  assert.deepEqual([shelf(begun.game).lumber, shelf(begun.game).steel, shelf(begun.game).bronze], [15, 15, 20]);
  const { game } = resolveTurn(begun.game, []);
  assert.equal(civ(game).forts[at(game, 4, 4)], 3);
  assert.equal(reason(game, FORT), 'предел уровня');
  assert.equal(reason(walled(2, known, { stock: { start: { lumber: 5, steel: 4 } } }), FORT), 'не хватает материалов');
});
