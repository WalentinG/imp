// Приёмка части 8в (раздел 11 свода «Флот»): блокада столицы снижает поступление товаров. Партия на карте с общим морем.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS, type Bundle } from '../src/content/index.ts';
import { loadGame, saveGame, type Game, type GameEvent, type Order } from '../src/index.ts';
import type { Caught } from '../src/modules/navy/api.ts';
import type { Deposit } from '../src/modules/stock/api.ts';
import { E, F, mission, port, sail, squads } from './fleets.ts';
import { built, deal, nav, patch, shelf, stocked } from './helpers.ts';
import { said, step, warring } from './lands.ts';
import { sea } from './sea.ts';
import { SIX } from './six.ts';

const SLOOPS = ['england-sloop-1', 'england-sloop-2'];
const TURNS = 12;

/** Франция возит груз порта (13,10) и покупает уголь; в Англии два шлюпа, обе воюют. */
function start(): Game {
  const rich = stocked(sea({ trade: { minors: [{ id: 'saxony', sells: { coal: 9 } }] } }), Object.fromEntries(SIX.map((p) => [p, { grain: 900, money: 90_000 }])));
  const game = built(warring(rich, [E, F]), { ports: [[13, 10]] });
  return squads(game, { owner: F, kind: 'carrack', n: 2 }, { owner: E, kind: 'sloop', n: 2 });
}

/** Блокада стоит с 3-го по 7-й ход: переход на 2-м, снятие — уход домой на 8-м. */
function orders(game: Game, turn: number, raid: boolean): Order[] {
  const plan = turn === 1 ? [deal(F, { coal: 4 })] : [];
  if (!raid) return plan;
  if (turn === 2) return [sail(game, SLOOPS, 2)];
  if (turn === 3) return [mission(SLOOPS, 'blockade', { port: port(game, F) })];
  return turn === 8 ? [sail(game, SLOOPS, 'home')] : plan;
}

const add = (bundles: readonly Bundle[]): Record<string, number> => Object.fromEntries(GOODS.map((g) => [g, bundles.reduce((sum, b) => sum + (b[g] ?? 0), 0)]));
const came = (events: readonly GameEvent[], power: string): Record<string, number> => add(said(events, 'stock/received').filter((d: Deposit) => d.power === power).map((d: Deposit) => d.goods));
const caughtIn = (events: readonly GameEvent[]): Caught[] => said(events, 'navy/caught');
const total = (goods: Bundle): number => Object.values(goods).reduce((sum, n) => sum + n, 0);

/** Суда целы после каждого хода: приёмка о грузе, а не о том, скольких потопили (Щ40). */
const mended = (game: Game): Game => patch(game, 'navy', { ships: nav(game).ships.map((s) => ({ ...s, damage: 0 })) });

function party(raid: boolean, reload = false): { events: (readonly GameEvent[])[]; game: Game } {
  let game = start();
  const events: (readonly GameEvent[])[] = [];
  for (let turn = 1; turn <= TURNS; turn++) {
    if (reload) game = loadGame(saveGame(game));
    const result = step(game, orders(game, turn, raid));
    events.push(result.events);
    game = mended(result.game);
  }
  return { events, game };
}

test('приёмка 8в: под блокадой столицы приходит меньше, охотник получает добычу, после снятия поступление прежнее', () => {
  const [calm, raided] = [party(false), party(true)];
  for (let turn = 1; turn <= TURNS; turn++) {
    const [free, cut] = [came(calm.events[turn - 1]!, F), came(raided.events[turn - 1]!, F)];
    const caught = caughtIn(raided.events[turn - 1]!);
    const blocked = turn >= 3 && turn <= 7;
    assert.equal(caught.length > 0, blocked, `ход ${turn}`);
    if (blocked) assert.ok(total(cut) < total(free), `ход ${turn}: ${total(cut)} против ${total(free)}`);
    else assert.deepEqual(cut, free, `ход ${turn}`);
  }
  assert.ok(total(add(raided.events.flatMap(caughtIn).map((c) => c.prize))) > 0);
  assert.deepEqual([...new Set(raided.events.flatMap(caughtIn).map((c) => c.kind))], ['transport', 'trade']);
  assert.ok(shelf(raided.game, F).coal < shelf(calm.game, F).coal);
});

test('приёмка 8в: на складах ничего не берётся из ниоткуда — потерянное одним равно добыче другого и потопленному', () => {
  const [calm, raided] = [party(false), party(true)];
  raided.events.forEach((events, i) => {
    const caught = caughtIn(events);
    const [goods, prize] = [add(caught.map((c) => c.goods)), add(caught.map((c) => c.prize))];
    const [free, cut] = [came(calm.events[i]!, F), came(events, F)];
    const [without, gained] = [came(calm.events[i]!, E), came(events, E)];
    for (const good of GOODS) {
      assert.equal(free[good]! - cut[good]!, goods[good], `ход ${i + 1}: ${good} потеряно`);
      assert.equal(gained[good]! - without[good]!, prize[good], `ход ${i + 1}: ${good} добыто`);
      assert.ok(prize[good]! <= goods[good]!);
    }
  });
});

test('приёмка 8в: партия с блокадой через сохранение после каждого хода совпадает точь-в-точь', () => {
  const [plain, reloaded] = [party(true), party(true, true)];
  assert.deepEqual(reloaded.events, plain.events);
  assert.equal(saveGame(reloaded.game), saveGame(plain.game));
});
