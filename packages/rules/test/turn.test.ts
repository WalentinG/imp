import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defineModule } from '../src/engine/index.ts';
import { answer, createGame, loadGame, resolveTurn, saveGame, validate } from '../src/index.ts';
import { dice, loadExample, market, play, playTurn } from './helpers.ts';

const grid = loadExample('portugal');
const modules = [dice, market];
const newGame = (seed = 42) => createGame(grid, { powers: ['portugal', 'spain'] }, seed, modules);

test('пустая партия без модулей: 100 ходов, год 1500 → 1700', () => {
  let game = createGame(grid, { powers: ['portugal'] }, 1, []);
  for (let i = 0; i < 100; i++) game = resolveTurn(game, []).game;
  assert.equal(game.state.turn, 101);
  assert.equal(game.state.year, 1700);
  assert.equal(resolveTurn(game, []).game.state.year, 1701);
});

test('100 ходов повторяются точь-в-точь', () => {
  const a = saveGame(play(newGame(), 100));
  const b = saveGame(play(newGame(), 100));
  assert.equal(a, b);
  assert.notEqual(a, saveGame(play(newGame(43), 100)));
});

test('сохранение посреди партии и загрузка дают ту же партию', () => {
  const straight = play(newGame(), 100);
  const restored = play(loadGame(saveGame(play(newGame(), 37)), modules), 63);
  assert.equal(saveGame(restored), saveGame(straight));
});

test('ход останавливается на вопросах; сохранение в этот момент работает', () => {
  const game = play(newGame(), 9); // следующий ход — 10-й, рынок спросит
  const paused = resolveTurn(game, []);
  assert.equal(paused.status, 'awaiting');
  assert.deepEqual(paused.questions.map((q) => q.id), ['10:portugal', '10:spain']);
  assert.equal(paused.game.state.turn, 10);
  assert.equal(validate(paused.game, { power: 'portugal', order: 'ping', n: 1 }).ok, false);
  assert.throws(() => resolveTurn(paused.game, []), /ответ/);
  assert.throws(() => answer(paused.game, [{ id: '10:portugal', value: true }]), /не совпадают/);

  const answers = [
    { id: '10:portugal', value: true },
    { id: '10:spain', value: false },
  ];
  const direct = answer(paused.game, answers);
  const viaSave = answer(loadGame(saveGame(paused.game), modules), answers);
  assert.equal(direct.status, 'done');
  assert.equal(saveGame(viaSave.game), saveGame(direct.game));
  const deals = direct.game.state.modules.market as { deals: string[] };
  assert.equal(deals.deals.length, 1);
  assert.match(deals.deals[0]!, /^10:10:portugal:/);
});

test('приказы: проверка, отклонённые попадают в события, принятые доходят до модуля', () => {
  const game = newGame();
  assert.deepEqual(validate(game, { power: 'portugal', order: 'ping', n: 1 }), { ok: true });
  assert.equal(validate(game, { power: 'france', order: 'ping', n: 1 }).ok, false);
  assert.equal(validate(game, { power: 'portugal', order: 'fly' }).ok, false);
  assert.deepEqual(validate(game, { power: 'portugal', order: 'ping' }), { ok: false, reason: 'нужно число n' });

  const result = playTurn(game, [
    { power: 'portugal', order: 'ping', n: 5 },
    { power: 'portugal', order: 'ping' },
  ]);
  assert.deepEqual(result.events.map((e) => e.type), ['engine/orderRejected', 'dice/pinged']);
  assert.equal((result.game.state.modules.dice as { pings: number }).pings, 1);
});

test('лишний бросок в одном модуле не сдвигает поток другого', () => {
  const greedy = defineModule<number>({ id: 'market', init: () => 0, phases: { trade: ({ rng }) => ({ state: rng.int(10) + rng.int(10) }) } });
  const a = play(createGame(grid, { powers: ['portugal'] }, 5, [dice, market]), 30);
  const b = play(createGame(grid, { powers: ['portugal'] }, 5, [dice, greedy]), 30);
  assert.deepEqual(a.state.modules.dice, b.state.modules.dice);
});

test('вход не меняется, состояние заморожено', () => {
  const game = newGame();
  const before = saveGame(game);
  playTurn(game, [{ power: 'portugal', order: 'ping', n: 1 }]);
  assert.equal(saveGame(game), before);
  const sneaky = defineModule<{ n: number }>({
    id: 'sneaky',
    init: () => ({ n: 0 }),
    phases: { summary: ({ read }) => { (read<{ pings: number }>('dice') as { pings: number }).pings = 99; return {}; } },
  });
  const g = createGame(grid, { powers: ['portugal'] }, 1, [dice, sneaky]);
  assert.throws(() => resolveTurn(g, []), TypeError);
});

test('модули партии: повторный id или имя приказа — ошибка; сохранение с другим набором не грузится', () => {
  assert.throws(() => createGame(grid, { powers: ['portugal'] }, 1, [dice, dice]), /дважды/);
  const clash = defineModule({ id: 'other', init: () => null, orders: { ping: () => ({ ok: true }) } });
  assert.throws(() => createGame(grid, { powers: ['portugal'] }, 1, [dice, clash]), /ping/);
  assert.throws(() => loadGame(saveGame(newGame()), [dice]), /не совпадают/);
});
