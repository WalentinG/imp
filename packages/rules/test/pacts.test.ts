// Пакты о ненападении и нарушенное слово: правила Ы8–Ы10 и Ы11 (для пакта) свода «Договоры», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate, type Game } from '../src/index.ts';
import { hasPact, pairKey, standingOf } from '../src/modules/diplomacy/api.ts';
import { patch, shelf } from './helpers.ts';
import { dip, foe, lands, said, step, ties, to, warring } from './lands.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const pact = (minor = 'alba', power = 'portugal') => ({ power, order: 'pact', minor });
const EMBASSIES = { portugal: { alba: 'embassy', bern: 'embassy' }, spain: { alba: 'embassy' } } as const;
/** Посольства стоят; отношения Португалии с Альбой и Берном. */
const friends = (alba = 20, bern = 40): Game => ties(lands(), { missions: EMBASSIES, relations: { portugal: { alba, bern }, spain: { alba: 0, bern: 0 } } });
/** То же, и пакт Португалии с Альбой уже есть. */
const pacted = (alba = 20, bern = 40): Game => patch(friends(alba, bern), 'diplomacy', { ...dip(friends(alba, bern)), pacts: [['portugal', 'alba']] });

test('Ы8: пакт предлагает держава с посольством; он бесплатный, страна согласна, действует с этого же хода', () => {
  const consulate = ties(lands(), { missions: { portugal: { alba: 'consulate' } } });
  assert.deepEqual(validate(consulate, pact()), refuse('нет посольства'));
  assert.deepEqual(validate(friends(), pact('saxony')), refuse('нет такой малой страны на карте'));
  assert.deepEqual(validate(warring(friends(), ['portugal', 'alba']), pact()), refuse('идёт война'));
  assert.deepEqual(validate(pacted(), pact()), refuse('пакт уже есть'));
  const { game, events } = step(friends(), [pact(), pact()]);
  assert.deepEqual(dip(game).pacts, [['portugal', 'alba']]);
  assert.deepEqual(said(events, 'diplomacy/pact'), [{ power: 'portugal', minor: 'alba' }]);
  assert.deepEqual(said(events, 'diplomacy/orderDropped').map((d) => d.reason), ['такой приказ уже отдан']);
  assert.equal(shelf(game).money, shelf(step(friends()).game).money);
  // В тот же ход пакт и война с этой страной вместе не исполняются, как и пакт со страной, которая присоединилась.
  const both = step(friends(), [pact(), foe('alba')]);
  assert.deepEqual([dip(both.game).pacts, said(both.events, 'diplomacy/orderDropped').map((d) => d.reason)], [[], ['война объявлена в этот ход']]);
  const joined = step(friends(100), [pact(), to('alba', 'join')]);
  assert.deepEqual([dip(joined.game).pacts, said(joined.events, 'diplomacy/orderDropped').map((d) => d.reason)], [[], ['страна присоединилась в этот ход']]);
});

test('Ы9: пакт даёт +10 к отношениям со страной, один раз, в сводке хода', () => {
  const { game, events } = step(friends(20), [pact()]);
  assert.equal(dip(game).relations.portugal!.alba, 30);
  assert.deepEqual(said(events, 'diplomacy/relation'), [{ power: 'portugal', minor: 'alba', from: 20, to: 30 }]);
  assert.equal(dip(step(game).game).relations.portugal!.alba, 30);
});

test('Ы10: пакт держится, пока страна независима; снять его можно только войной', () => {
  let game = pacted();
  for (let i = 0; i < 3; i++) game = step(game).game;
  assert.equal(hasPact(dip(game), 'portugal', 'alba'), true);
  // Альбу присоединила Испания: страны нет, пакта нет.
  const joined = ties(pacted(), { relations: { spain: { alba: 100 }, portugal: { alba: 20 } } });
  const gone = step(joined, [to('alba', 'join', 'spain')]).game;
  assert.deepEqual(dip(gone).pacts, []);
  // Война снимает пакт, и мир его не возвращает.
  const war = step(pacted(), [foe('alba')]).game;
  assert.deepEqual(dip(war).pacts, []);
  const peace = step(war, [foe('alba', 'peace')]).game;
  assert.deepEqual([dip(peace).wars, dip(peace).pacts], [[], []]);
});

test('Ы11: нарушил пакт — минус 30 со всеми, с державами и с малыми странами; пример раздела 3', () => {
  // У Португалии с Альбой пакт, у Испании с Альбой 55; у Португалии с Берном 40.
  const start = ties(pacted(), { relations: { spain: { alba: 55, bern: 0 } } });
  const { game, events } = step(start, [foe('alba')]);
  assert.deepEqual(said(events, 'diplomacy/breach'), [{ power: 'portugal', reason: 'pact' }]);
  assert.equal(dip(game).relations.portugal!.alba, 0); // Ю7
  assert.equal(dip(game).relations.portugal!.bern, 10);
  assert.equal(standingOf(dip(game), 'portugal', 'spain'), -40); // −30 слово, −10 друг жертвы
  // Без пакта слова не нарушить: отношения держав не меняются.
  const plain = step(friends(), [foe('alba')]);
  assert.deepEqual(said(plain.events, 'diplomacy/breach'), []);
  assert.equal(dip(plain.game).standing[pairKey('portugal', 'spain')], 0);
});
