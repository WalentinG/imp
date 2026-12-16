// Склад: правила С1–С3, Д1, Д3 сводов, фаза 0 «приём приказов» и счёт в финансах.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OK } from '../src/core/index.ts';
import type { Bundle } from '../src/content/index.ts';
import { defineModule } from '../src/engine/index.ts';
import { createGame, resolveTurn, type Game } from '../src/index.ts';
import { account, claim, deposit, granted, has, type StockState } from '../src/modules/stock/api.ts';
import { stock } from '../src/modules/stock/index.ts';
import { loadExample } from './helpers.ts';

const grid = loadExample('portugal');

/** Заказчик для тестов: приказ `buy` запрашивает расход в фазе 0, `bring` привозит товар в фазе поступления. */
const buyer = defineModule<string[]>({
  id: 'buyer',
  init: () => [],
  orders: { buy: () => OK, bring: () => OK },
  phases: {
    orders: ({ orders }) => ({
      events: orders.filter((o) => o.order === 'buy').map((o, i) => claim(`buy:${i}`, o.power, o.cost as Bundle)),
    }),
    delivery: ({ orders }) => ({ events: orders.filter((o) => o.order === 'bring').map((o) => deposit(o.power, o.goods as Bundle)) }),
    civilians: ({ orders, events }) => ({ state: orders.filter((o) => o.order === 'buy').map((_, i) => `${i}:${granted(events, `buy:${i}`)}`) }),
  },
});

const newGame = (settings?: unknown) => createGame(grid, { powers: ['portugal', 'spain'], modules: { stock: settings } }, 1, [buyer, stock]);
const shelf = (game: Game, power = 'portugal') => (game.state.modules.stock as StockState)[power]!;
const buy = (cost: Bundle, power = 'portugal') => ({ power, order: 'buy', cost });

test('С1: у державы один склад, товары не уходят ниже нуля', () => {
  const game = newGame();
  assert.deepEqual(Object.keys(game.state.modules.stock as StockState), ['portugal', 'spain']);
  const after = resolveTurn(game, [buy({ lumber: 7 }), buy({ lumber: 7 }), buy({ lumber: 3 })]);
  assert.equal(shelf(after.game).lumber, 0);
  assert.ok(Object.values(shelf(after.game)).every((n) => n >= 0));
  assert.equal(shelf(after.game, 'spain').lumber, 10);
});

test('С2: стартовый склад — доски, чугун, зерно, бумага, ткань и деньги, остальное 0; меняется настройкой', () => {
  const start = Object.entries(shelf(newGame())).filter(([, n]) => n > 0);
  assert.deepEqual(Object.fromEntries(start), { lumber: 10, castIron: 10, grain: 8, paper: 6, cloth: 4, money: 2500 });
  assert.equal(shelf(newGame({ start: { lumber: 3 } })).castIron, 0);
  assert.throws(() => newGame({ start: { ivory: 1 } as Bundle }), /стартовый склад/);
});

test('Д1: казна — строка money на складе: целое число; без предела долга трата не уводит её ниже нуля', () => {
  assert.throws(() => newGame({ start: { money: 0.5 } }), /стартовый склад/);
  const { game } = resolveTurn(newGame({ start: { money: 100 } }), [buy({ money: 60 }), buy({ money: 60 })]);
  assert.equal(shelf(game).money, 40);
});

test('Д3: в начале у всех держав поровну, $2500', () => {
  assert.deepEqual([shelf(newGame()).money, shelf(newGame(), 'spain').money], [2500, 2500]);
});

test('С3: доски и чугун только тратятся; привезённое приходит в фазе поступления', () => {
  let game = newGame();
  for (let turn = 0; turn < 5; turn++) {
    const before = shelf(game);
    game = resolveTurn(game, [buy({ lumber: 1, castIron: 1 }), { power: 'portugal', order: 'bring', goods: { grain: 2 } }]).game;
    assert.equal(shelf(game).lumber, before.lumber - 1);
    assert.equal(shelf(game).castIron, before.castIron - 1);
    assert.equal(shelf(game).grain, before.grain + 2);
  }
});

test('фаза 0: склад списывает по порядку приказов и отклоняет то, на что не хватило', () => {
  const result = resolveTurn(newGame(), [buy({ lumber: 6, castIron: 1 }), buy({ lumber: 6 }), buy({ lumber: 4 })]);
  assert.deepEqual(result.events.map((e) => e.type).filter((t) => t !== 'stock/claim'), ['stock/spent', 'stock/refused', 'stock/spent']);
  assert.deepEqual(result.game.state.modules.buyer, ['0:true', '1:false', '2:true']);
  assert.deepEqual([shelf(result.game).lumber, shelf(result.game).castIron], [0, 9]);
  assert.equal(has(result.game.state.modules.stock as StockState, 'portugal', { castIron: 9 }), true);
  assert.equal(has(result.game.state.modules.stock as StockState, 'portugal', { castIron: 10 }), false);
});

test('торговля: склад списывает сразу, а приход этой фазы принимает только в поступлении', () => {
  const dealer = defineModule<number[]>({
    id: 'dealer',
    init: () => [],
    phases: {
      trade: ({ events }) => ({ events: [claim('sell', 'portugal', { lumber: 4 }), claim('dear', 'portugal', { money: 9999 }), deposit('portugal', { money: 50 })], state: [events.length] }),
      naval: ({ self, read }) => {
        const { lumber, money } = read<StockState>('stock').portugal!;
        return { state: [...self, lumber, money] };
      },
    },
  });
  const { game, events } = resolveTurn(createGame(grid, { powers: ['portugal'] }, 1, [dealer, stock]), []);
  assert.deepEqual(game.state.modules.dealer, [0, 6, 2500]);
  assert.deepEqual([shelf(game).lumber, shelf(game).money], [6, 2550]);
  assert.deepEqual(events.filter((e) => /spent|refused/.test(e.type)).map((e) => e.type), ['stock/spent', 'stock/refused']);
});

/** Заказчик поступления: приказ `eat` просит расход, `make` объявляет приход ещё в производстве. */
const eater = defineModule<null>({
  id: 'eater',
  init: () => null,
  orders: { eat: () => OK, make: () => OK },
  phases: {
    production: ({ orders }) => ({ events: orders.filter((o) => o.order === 'make').map((o) => deposit(o.power, o.goods as Bundle)) }),
    delivery: ({ orders }) => ({ events: orders.filter((o) => o.order === 'eat').map((o, i) => claim(`eat:${i}`, o.power, o.cost as Bundle)) }),
  },
});

test('поступление: сначала приход, потом списание; запросы фазы 0 второй раз не трогаются', () => {
  const game = createGame(grid, { powers: ['portugal'] }, 1, [buyer, eater, stock]);
  const eat = (cost: Bundle) => ({ power: 'portugal', order: 'eat', cost });
  const make = { power: 'portugal', order: 'make', goods: { grain: 2, lumber: 30 } };
  // На 20 досок в фазе 0 не хватило. В поступлении доски пришли, но отказ остаётся отказом.
  const result = resolveTurn(game, [buy({ lumber: 3 }), buy({ lumber: 20 }), make, eat({ grain: 10 }), eat({ grain: 1 })]);
  assert.deepEqual([shelf(result.game).lumber, shelf(result.game).grain], [10 - 3 + 30, 8 + 2 - 10]);
  const answers = result.events.filter((e) => /spent|refused/.test(e.type)).map((e) => `${e.type} ${(e.data as { id: string }).id}`);
  assert.deepEqual(answers, ['stock/spent buy:0', 'stock/refused buy:1', 'stock/spent eat:0', 'stock/refused eat:1']);
});

test('финансы: склад отвечает на запросы, потом меняет казну и предел; отказа нет, приход не принимается', () => {
  const bank = defineModule<null>({
    id: 'bank',
    init: () => null,
    phases: { finance: () => ({ events: [claim('sold', 'portugal', { lumber: 4 }), account('portugal', -150, 70), deposit('portugal', { money: 999 })] }) },
  });
  const game = createGame(grid, { powers: ['portugal', 'spain'], modules: { stock: { start: { lumber: 10, money: 100 } } } }, 1, [bank, stock]);
  assert.equal((game.state.modules.stock as StockState).portugal!.limit, 0);
  const result = resolveTurn(game, []);
  const { lumber, money, limit } = (result.game.state.modules.stock as StockState).portugal!;
  assert.deepEqual({ lumber, money, limit }, { lumber: 6, money: -50, limit: 70 });
  assert.equal(shelf(result.game, 'spain').money, 100);
  const broken = defineModule<null>({ id: 'bank', init: () => null, phases: { finance: () => ({ events: [account('portugal', 0.5, 0)] }) } });
  assert.throws(() => resolveTurn(createGame(grid, { powers: ['portugal'] }, 1, [broken, stock]), []), /счёт/);
});
