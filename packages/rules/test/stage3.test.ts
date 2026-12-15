// Приёмка этапа 3: партия на portugal.json, 20 ходов. Журнал текстом — npm run journal.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, saveGame } from '../src/index.ts';
import { TURNS, playScript, scriptGame } from './journal.ts';
import { ind, unit } from './helpers.ts';

test('приёмка этапа 3: бумага и ткань выпущены, строитель куплен, крестьянин нанят, голода нет', () => {
  const { game, events } = playScript(scriptGame());
  const of = (type: string): any[] => events.filter((e) => e.type === type).map((e) => e.data);
  assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused/.test(e.type)), []);
  const made = of('industry/produced').map((d) => d.goods);
  assert.ok(made.some((goods) => goods.paper > 0) && made.some((goods) => goods.cloth > 0));
  assert.ok(unit(game, 'portugal-builder-2'));
  assert.equal(of('industry/recruited').length, 2);
  assert.equal(ind(game).workers.portugal!.peasant.total, 4 + 2);
  assert.ok(of('industry/fed').every((d) => d.died === 0));
});

test('приёмка этапа 3: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  const straight = playScript(scriptGame());
  let game = scriptGame();
  let text: string[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const step = playScript(loadGame(saveGame(game)), n, n);
    game = step.game;
    text.push(step.text);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.equal(text.join('\n'), straight.text);
});
