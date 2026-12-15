// Консульства и посольства: правила А1–А5 свода «Дипломатия», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate } from '../src/index.ts';
import { shelf, stocked } from './helpers.ts';
import { dip, lands, said, step, ties, to } from './lands.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const withConsulate = () => ties(lands(), { missions: { portugal: { alba: 'consulate' } } });

test('А1: консульство стоит $500, посольство — $1000; страна не отказывает', () => {
  const game = withConsulate();
  const spent = (order = to('alba', 'embassy')) => shelf(step(game).game).money - shelf(step(game, [order]).game).money;
  assert.equal(spent(to('bern', 'consulate')), 500);
  assert.equal(spent(), 1000);
  assert.deepEqual(validate(stocked(game, { portugal: { money: 499 } }), to('bern', 'consulate')), refuse('не хватает денег'));
  assert.deepEqual(validate(stocked(game, { portugal: { money: 999 } }), to('alba', 'embassy')), refuse('не хватает денег'));
  // Предел долга — тоже деньги (Д9).
  assert.equal(validate(stocked(game, { portugal: { money: 999, limit: 1 } }), to('alba', 'embassy')).ok, true);
  for (const minor of ['saxony', 'spain', undefined]) assert.deepEqual(validate(game, { power: 'portugal', order: 'consulate', minor }), refuse('нет такой малой страны на карте'));
});

test('А2: посольство требует консульства в этой же стране', () => {
  const game = withConsulate();
  assert.equal(validate(game, to('alba', 'embassy')).ok, true);
  assert.deepEqual(validate(game, to('bern', 'embassy')), refuse('нет консульства'));
  assert.deepEqual(validate(game, to('alba', 'embassy', 'spain')), refuse('нет консульства'));
});

test('А3: посольство требует науки «дипломатический опыт», консульство — нет', () => {
  const game = ties(lands({ technology: {} }), { missions: { portugal: { alba: 'consulate' } } });
  assert.deepEqual(validate(game, to('alba', 'embassy')), refuse('нужна наука'));
  assert.equal(validate(game, to('bern', 'consulate')).ok, true);
});

test('А4: плата в фазе 0, представительство работает со следующего хода', () => {
  const order = to('alba', 'consulate');
  const { game, events } = step(lands(), [order, order]);
  const types = events.map((e) => e.type);
  assert.ok(types.indexOf('stock/spent') < types.indexOf('transport/shipped'));
  assert.deepEqual(said(events, 'diplomacy/opened'), [{ power: 'portugal', minor: 'alba', mission: 'consulate' }]);
  assert.equal(dip(game).missions.portugal!.alba, 'consulate');
  // Повтор отпал, деньги сняты один раз.
  assert.deepEqual(said(events, 'diplomacy/orderDropped').map((d) => d.reason), ['такой приказ уже отдан']);
  assert.equal(said(events, 'stock/spent').filter((c) => c.id.startsWith('diplomacy:')).length, 1);
  // Денег хватило только на первое из двух.
  const poor = step(stocked(lands(), { portugal: { money: 700 } }), [order, to('bern', 'consulate')]);
  assert.deepEqual(dip(poor.game).missions.portugal, { alba: 'consulate' });
  assert.deepEqual(said(poor.events, 'diplomacy/orderDropped'), [{ order: to('bern', 'consulate'), reason: 'не хватило денег' }]);
});

test('А5: в стране стоят представительства всех держав; у державы там одно, второго не купить', () => {
  let { game } = step(lands(), [to('alba', 'consulate'), to('alba', 'consulate', 'spain')]);
  assert.deepEqual(validate(game, to('alba', 'consulate')), refuse('представительство уже есть'));
  ({ game } = step(game, [to('alba', 'embassy')]));
  assert.deepEqual(dip(game).missions, { portugal: { alba: 'embassy' }, spain: { alba: 'consulate' } });
  assert.deepEqual(validate(game, to('alba', 'consulate')), refuse('представительство уже есть'));
  assert.deepEqual(validate(game, to('alba', 'embassy')), refuse('посольство уже есть'));
});
