// Помощь малым странам: правила А8 и А9 свода «Дипломатия», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate, type Game } from '../src/index.ts';
import { shelf, stocked } from './helpers.ts';
import { aid, dip, lands, said, step, ties } from './lands.ts';

const refuse = (reason: string) => ({ ok: false, reason });
/** Посольство в Альбе, консульство в Берне. */
const start = (): Game => ties(lands(), { missions: { portugal: { alba: 'embassy', bern: 'consulate' } } });
const both = (): Game => ties(lands(), { missions: { portugal: { alba: 'embassy', bern: 'embassy' } } });
const rel = (game: Game) => dip(game).relations.portugal!;

test('А8: держава с посольством дарит стране $100, $300, $1000 или $3000 за ход: +1, +2, +4, +7', () => {
  for (const [sum, gain] of [[100, 1], [300, 2], [1000, 4], [3000, 7]] as const) {
    const { game, events } = step(start(), [aid({ alba: sum })]);
    assert.deepEqual(rel(game), { alba: gain, bern: 0 });
    assert.equal(shelf(step(start()).game).money - shelf(game).money, sum);
    assert.deepEqual(said(events, 'diplomacy/aided'), [{ power: 'portugal', minor: 'alba', sum }]);
    assert.deepEqual(said(events, 'diplomacy/relation'), [{ power: 'portugal', minor: 'alba', from: 0, to: gain }]);
  }
  assert.deepEqual(validate(start(), aid({ alba: 200 })), refuse('дарить можно $100, $300, $1000, $3000'));
  assert.deepEqual(validate(start(), aid({ bern: 100 })), refuse('нет посольства'));
  assert.deepEqual(validate(start(), aid({ saxony: 100 })), refuse('нет такой малой страны на карте'));
  assert.equal(validate(start(), { power: 'portugal', order: 'aid' }).ok, false);
  assert.deepEqual(validate(stocked(both(), { portugal: { money: 399 } }), aid({ alba: 100, bern: 300 })), refuse('не хватает денег'));
});

test('А9: план помощи держится, новый заменяет его целиком; не хватило денег — подарка нет, план остаётся', () => {
  let { game } = step(both(), [aid({ alba: 300 }), aid({ alba: 3000 })]); // из двух действует первый
  assert.deepEqual(rel(game), { alba: 2, bern: 0 });
  ({ game } = step(game));
  assert.deepEqual(rel(game), { alba: 4, bern: 0 });
  ({ game } = step(game, [aid({ bern: 100 })]));
  assert.deepEqual([rel(game), dip(game).aid.portugal], [{ alba: 4, bern: 1 }, { bern: 100 }]);
  const poor = step(stocked(game, { portugal: { money: 99 } }));
  assert.deepEqual(said(poor.events, 'diplomacy/aided'), []);
  assert.deepEqual(rel(poor.game), { alba: 4, bern: 1 });
  ({ game } = step(stocked(poor.game, { portugal: { money: 100 } })));
  assert.deepEqual(rel(game), { alba: 4, bern: 2 });
  ({ game } = step(game, [aid({})]));
  assert.deepEqual([rel(game), dip(game).aid.portugal], [{ alba: 4, bern: 2 }, {}]);
});
