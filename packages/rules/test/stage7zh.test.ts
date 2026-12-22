// Приёмка части 7ж: три воина с союзниками и три дипломата-заступника, 150 ходов, партии 2, 3 и 11
// («Свод правил — договоры», раздел 11). Журнал — npm run journal:treaties.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, saveGame, type GameEvent } from '../src/index.ts';
import type { Call, Declared } from '../src/modules/diplomacy/api.ts';
import { sameJournal } from './journalHashes.ts';
import { DEFENDERS, SEEDS, playTreaties, treatiesJournal } from './journalTreaties.ts';
import { TURNS } from './journalWar.ts';
import { said } from './lands.ts';

const games = SEEDS.map((seed) => playTreaties(seed));
const wars = (events: readonly GameEvent[], reason: Declared['reason']): Declared[] => (said(events, 'diplomacy/war') as Declared[]).filter((w) => w.reason === reason);

test('приёмка 7ж: в трёх партиях вместе есть союз, вызов с ответом, заступничество и присоединение малой страны', () => {
  const all = games.flatMap((g) => g.turns.flat());
  for (const type of ['allied', 'called', 'pleaded', 'joined']) assert.ok(said(all, `diplomacy/${type}`).length > 0, type);
  assert.ok(wars(all, 'call').length > 0);
  assert.ok(wars(all, 'defence').length > 0 && wars(all, 'defence').every((w) => DEFENDERS.includes(w.power)));
});

test('приёмка 7ж: на вызов отвечают на следующий ход, слова никто не нарушает, отказов и голода рабочих нет', () => {
  for (const [i, { turns }] of games.entries()) {
    const name = `партия ${SEEDS[i]}`;
    assert.equal(turns.length, TURNS);
    const events = turns.flat();
    assert.deepEqual([said(events, 'engine/orderRejected'), said(events, 'diplomacy/breach')], [[], []], name);
    assert.ok(said(events, 'industry/fed').every((d) => d.died === 0), name);
    for (const [n, list] of turns.entries())
      for (const { power, to } of wars(list, 'call')) assert.ok((said(turns[n - 1]!, 'diplomacy/called') as Call[]).some((c) => c.ally === power && c.attacker === to), name);
  }
});

test('приёмка 7ж: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  for (const [i, seed] of SEEDS.entries()) {
    const saved = playTreaties(seed, (game) => loadGame(saveGame(game)));
    assert.deepEqual(saved.turns, games[i]!.turns);
    assert.equal(saveGame(saved.game), saveGame(games[i]!.game));
  }
});

test('журнал партий совпадает с хешем из journals.json', () => sameJournal('journal:treaties', treatiesJournal(games)));
