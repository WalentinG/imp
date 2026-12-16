// Приёмка части 6б: бот-дипломат против пяти прежних ботов («Свод правил — дипломатия», раздел 10). Журнал — npm run journal:diplomat.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, saveGame, type GameEvent } from '../src/index.ts';
import { pol } from './helpers.ts';
import { DIPLOMAT, LIMIT, SEEDS, diplomatJournal, playDiplomat } from './journalDiplomat.ts';
import { sameJournal } from './journalHashes.ts';
import { said } from './lands.ts';
import { twelve } from './twelve.ts';

const played = SEEDS.map((seed) => playDiplomat(twelve(seed)));

for (const [i, seed] of SEEDS.entries())
  test(`приёмка 6б: партия ${seed} — дипломат побеждает не позже ${LIMIT}-го хода, отказов и банкротов нет`, () => {
    const { game, events, won } = played[i]!;
    assert.ok(won && won <= LIMIT, `ход победы: ${won}`);
    assert.deepEqual(said(events, 'politics/won'), [{ power: DIPLOMAT, provinces: 13, needed: 13 }]);
    assert.equal(pol(game).winner, DIPLOMAT);
    assert.equal(said(events, 'politics/annexed').length, 4);
    assert.deepEqual(events.filter((e) => /Rejected|Dropped|bankrupt/.test(e.type)), []);
  });

test('приёмка 6б: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  const straight = played[0]!;
  let game = twelve();
  const events: GameEvent[] = [];
  for (let n = 1; n <= straight.won!; n++) {
    const step = playDiplomat(loadGame(saveGame(game)), 1);
    game = step.game;
    events.push(...step.events);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.deepEqual(events, straight.events);
});

test('журнал партий совпадает с хешем из journals.json', () => sameJournal('journal:diplomat', diplomatJournal(played)));
