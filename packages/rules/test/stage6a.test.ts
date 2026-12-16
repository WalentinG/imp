// Приёмка части 6а: шесть прежних ботов на карте с шестью малыми странами («Свод правил — дипломатия», раздел 10).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, resolveTurn, saveGame, viewFor } from '../src/index.ts';
import { provincesToWin } from '../src/modules/politics/api.ts';
import type { Deal, Priced } from '../src/modules/trade/api.ts';
import { civ, pol, shelf } from './helpers.ts';
import { TURNS, playBots } from './journal4.ts';
import { SIX } from './six.ts';
import { LANDS, twelve } from './twelve.ts';

test('карта 6а: 24 области, у страны три с тремя городами; за ход она даёт 2 шерсти, 2 древесины и руду у городов', () => {
  const game = twelve();
  assert.equal(game.board.provinces.size, 24);
  assert.equal(provincesToWin(game.board, game.state.settings), 13);
  const { owners } = viewFor(game, 'england');
  for (const land of LANDS) {
    const own = Object.keys(owners).filter((p) => owners[p] === land).map(Number);
    assert.equal(own.length, 3);
    assert.equal(game.board.towns.filter((t) => own.includes(t.province)).length, 3);
  }
  const ores = Object.keys(civ(game).levels).filter((id) => civ(game).deposits[Number(id)]).length;
  const supply = Object.fromEntries(resolveTurn(game, []).events.filter((e) => e.type === 'trade/priced').map((e) => e.data as Priced).map((d) => [d.good, d.supply]));
  const { wool, timber, iron = 0, copper = 0, tin = 0, coal = 0 } = supply;
  assert.deepEqual([wool, timber, iron + copper + tin + coal], [12, 12, ores]);
});

test('приёмка 6а: 100 ходов шести ботов — страны продают сырьё со своей земли, голода нет, победителя нет', () => {
  const start = twelve();
  const { game, events } = playBots(start, TURNS, (g) => {
    for (const power of SIX) assert.ok(Object.values(shelf(g, power)).every((n) => n >= 0), `${power}, ход ${g.state.turn}`);
  });
  const of = (type: string): any[] => events.filter((e) => e.type === type).map((e) => e.data);
  assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused/.test(e.type)), []);
  const deals = of('trade/deal') as Deal[];
  for (const land of LANDS) {
    assert.ok(deals.some((d) => d.seller === land), `${land} ничего не продала`);
    assert.ok(deals.some((d) => d.buyer === land), `${land} ничего не купила`);
  }
  assert.ok(of('industry/fed').every((d) => d.died === 0));
  assert.deepEqual(of('politics/won'), []);
  assert.equal(pol(game).winner, null);
  assert.deepEqual(pol(game), pol(start));
});

test('приёмка 6а: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  const straight = playBots(twelve());
  let game = twelve();
  const events: unknown[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const step = playBots(loadGame(saveGame(game)), 1);
    game = step.game;
    events.push(...step.events);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.deepEqual(events, straight.events);
});
