// Приёмка части 8г: шесть воинов с флотом на островах, 150 ходов, партии 1, 2 и 3 («Свод правил — флот», раздел 11). Журнал — npm run journal:sea.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, saveGame } from '../src/index.ts';
import { sameJournal } from './journalHashes.ts';
import { playSea, seaJournal, taken } from './journalSea.ts';
import { SEEDS, TURNS } from './journalWar.ts';
import { said } from './lands.ts';

const games = SEEDS.map((seed) => playSea(seed));

test('приёмка 8г: в каждой партии есть морские бои, перехваты и область, взятая с моря', () => {
  for (const [i, { turns, games: states }] of games.entries()) {
    const name = `партия ${SEEDS[i]}`;
    assert.equal(turns.length, TURNS);
    for (const type of ['navy/battle', 'navy/caught']) assert.ok(said(turns.flat(), type).length > 0, `${name}: ${type}`);
    assert.ok(turns.some((events, n) => n > 0 && taken(events, states[n - 1]!).length > 0), `${name}: с моря`);
  }
});

test('приёмка 8г: рабочие не голодают, корабли от голода не гибнут, отказов нет', () => {
  for (const [i, { turns }] of games.entries()) {
    const events = turns.flat();
    const name = `партия ${SEEDS[i]}`;
    assert.ok(said(events, 'industry/fed').every((d) => d.died === 0), name);
    assert.deepEqual([said(events, 'navy/lost').filter((l) => l.reason === 'голод'), said(events, 'engine/orderRejected')], [[], []], name);
  }
});

test('приёмка 8г: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  for (const [i, seed] of SEEDS.entries()) {
    const saved = playSea(seed, (game) => loadGame(saveGame(game)));
    assert.deepEqual(saved.turns, games[i]!.turns);
    assert.equal(saveGame(saved.game), saveGame(games[i]!.game));
  }
});

test('журнал партий совпадает с хешем из journals.json', () => sameJournal('journal:sea', seaJournal(games)));
