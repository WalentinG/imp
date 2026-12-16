// Приёмка этапа 5б: шесть учёных ботов, 250 ходов. Журнал текстом — npm run journal:scholars
// («Свод правил — наука», раздел 11, часть 5б).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, resolveTurn, saveGame, type GameEvent } from '../src/index.ts';
import { shelf } from './helpers.ts';
import { botGame } from './journal4.ts';
import { TURNS, playScholars } from './journal5b.ts';
import { sameJournal } from './journalHashes.ts';
import { scholarBot } from './scholar.ts';
import { SIX } from './six.ts';

const straight = playScholars();

test('приёмка этапа 5б: все шестеро проходят дерево, первый не раньше 50-го хода, последний не позже 200-го', () => {
  const { done, events } = straight;
  assert.deepEqual(Object.keys(done).sort(), [...SIX]);
  const turns = Object.values(done);
  assert.ok(Math.min(...turns) >= 50 && Math.max(...turns) <= 200, JSON.stringify(done));
  assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused|bankrupt/.test(e.type)), []);
});

test('приёмка этапа 5б: за науку платят только своими деньгами — казна от самой платы ниже нуля не уходит', () => {
  let game = botGame();
  for (let n = 1; n <= TURNS; n++) {
    const result = resolveTurn(game, SIX.flatMap((power) => scholarBot(game, power)));
    for (const power of SIX) {
      const paid = result.events
        .filter((e) => e.type === 'stock/spent')
        .map((e) => e.data as { id: string; power: string; cost: { money?: number } })
        .filter((c) => c.power === power && c.id.startsWith('technology:'))
        .reduce((sum, c) => sum + c.cost.money!, 0);
      if (paid) assert.ok(shelf(game, power).money - paid >= 0, `${power}, ход ${n}`);
    }
    game = result.game;
  }
});

test('приёмка этапа 5б: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  let game = botGame();
  const events: GameEvent[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const step = playScholars(loadGame(saveGame(game)), 1);
    game = step.game;
    events.push(...step.events);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.deepEqual(events, straight.events);
});

test('журнал партий совпадает с хешем из journals.json', () => sameJournal('journal:scholars', straight.text));
