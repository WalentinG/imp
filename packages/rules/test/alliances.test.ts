// Союзы держав: правила Ы11 (для союзника) и Ы12–Ы15 свода «Договоры», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate } from '../src/index.ts';
import { alliedWith, pairKey, standingOf } from '../src/modules/diplomacy/api.ts';
import { trio } from './helpers.ts';
import { allied, dip, foe, lands, said, standings, step } from './lands.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const ally = (to: string, power = 'portugal') => ({ power, order: 'ally', to });
const leave = (to: string, power = 'portugal') => ({ power, order: 'leave', to });
const friends = (game = lands()) => alliedWith(dip(game), 'portugal', 'spain');

test('Ы12: союз наступает, когда его предложили обе; предложение живёт свой ход и следующий', () => {
  const one = step(lands(), [ally('spain')]);
  assert.equal(friends(one.game), false);
  assert.deepEqual(said(one.events, 'diplomacy/allianceOffered'), [{ power: 'portugal', to: 'spain' }]);
  // Ответ в следующий ход замыкает союз, через ход — уже поздно.
  const both = step(one.game, [ally('portugal', 'spain')]);
  assert.equal(friends(both.game), true);
  assert.deepEqual(said(both.events, 'diplomacy/allied'), [{ a: 'portugal', b: 'spain' }]);
  assert.equal(friends(step(step(one.game).game, [ally('portugal', 'spain')]).game), false);
  // В один ход оба.
  const same = step(lands(), [ally('spain'), ally('portugal', 'spain')]);
  assert.deepEqual([friends(same.game), dip(same.game).proposals], [true, []]);
  // Повтор приказа отпадает, как у прежних.
  assert.deepEqual(said(step(lands(), [ally('spain'), ally('spain')]).events, 'diplomacy/orderDropped').map((d) => d.reason), ['такой приказ уже отдан']);
  // Война, объявленная в этот же ход, союз не пропускает.
  const war = step(lands(), [ally('spain'), ally('portugal', 'spain'), foe('spain')]);
  assert.deepEqual([friends(war.game), said(war.events, 'diplomacy/orderDropped').map((d) => d.reason)], [false, ['идёт война', 'идёт война']]);
});

test('Ы13: предложить союз можно, если отношения не ниже нуля и войны между державами нет', () => {
  assert.equal(validate(lands(), ally('spain')).ok, true);
  assert.deepEqual(validate(standings(lands(), { [pairKey('portugal', 'spain')]: -1 }), ally('spain')), refuse('отношения -1, а нужно 0'));
  assert.equal(validate(standings(lands(), { [pairKey('portugal', 'spain')]: 0 }), ally('spain')).ok, true);
  assert.deepEqual(validate(lands(), ally('portugal')), refuse('это ты сам'));
  assert.deepEqual(validate(lands(), ally('france')), refuse('нет такой державы'));
  assert.deepEqual(validate(lands(), ally('alba')), refuse('нет такой державы'));
  assert.deepEqual(validate(allied(lands(), ['portugal', 'spain']), ally('spain')), refuse('союз уже есть'));
  assert.deepEqual(validate(allied(lands(), ['portugal', 'spain']), ally('portugal', 'spain')), refuse('союз уже есть'));
  // Дальше отношения на союз не влияют: упали ниже нуля — союз стоит.
  const bad = step(standings(allied(lands(), ['portugal', 'spain']), { [pairKey('portugal', 'spain')]: -50 }));
  assert.equal(friends(bad.game), true);
});

test('Ы14: союзов у державы может быть сколько угодно', () => {
  const game = allied(trio(), ['portugal', 'spain'], ['portugal', 'france']);
  const after = step(game, [ally('france', 'spain'), ally('spain', 'france')]).game;
  assert.deepEqual([...dip(after).alliances].sort(), ['france|portugal', 'france|spain', 'portugal|spain']);
});

test('Ы15: выйти из союза можно приказом, в тот же ход и без штрафа', () => {
  assert.deepEqual(validate(lands(), leave('spain')), refuse('союза нет'));
  const start = allied(lands(), ['portugal', 'spain']);
  assert.equal(validate(start, leave('spain')).ok, true);
  const { game, events } = step(start, [leave('spain')]);
  assert.equal(friends(game), false);
  assert.deepEqual(said(events, 'diplomacy/allianceEnded'), [{ power: 'portugal', with: 'spain', reason: 'leave' }]);
  assert.deepEqual([said(events, 'diplomacy/breach'), standingOf(dip(game), 'portugal', 'spain')], [[], 0]);
  // Оба вышли в один ход: второй выход отпадает, союза нет.
  const both = step(start, [leave('spain'), leave('portugal', 'spain')]);
  assert.deepEqual([friends(both.game), said(both.events, 'diplomacy/orderDropped').map((d) => d.reason)], [false, ['союза уже нет']]);
});

test('Ы11 (союзник): война союзнику — нарушенное слово: союз кончается, минус 30 со всеми', () => {
  const start = allied(trio(), ['portugal', 'spain']);
  const { game, events } = step(start, [foe('spain')]);
  assert.deepEqual(said(events, 'diplomacy/breach'), [{ power: 'portugal', reason: 'ally' }]);
  assert.deepEqual(said(events, 'diplomacy/allianceEnded'), [{ power: 'portugal', with: 'spain', reason: 'war' }]);
  assert.equal(friends(game), false);
  // −20 война (Ы5) и −30 слово с Испанией; с Францией — только слово.
  assert.deepEqual([standingOf(dip(game), 'portugal', 'spain'), standingOf(dip(game), 'portugal', 'france')], [-50, -30]);
  // Войну чужому союзнику слова не нарушает.
  assert.deepEqual(said(step(allied(trio(), ['spain', 'france']), [foe('spain')]).events, 'diplomacy/breach'), []);
});
