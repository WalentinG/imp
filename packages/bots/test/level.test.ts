// Сложность: свод «Соперники», Ъ26–Ъ28 и приёмка 10г. Замер уровней — npm run tournament -- --rival levels.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, resolveTurn, seenBy, validate, type Game, type Order } from '@imp/rules';
import type { ArmyState } from '@imp/rules/modules/army';
import type { DiplomacyState } from '@imp/rules/modules/diplomacy';
import type { StockState } from '@imp/rules/modules/stock';
import type { TechnologyState } from '@imp/rules/modules/technology';
import { LEVEL_NAMES, atLevel, bot, byCountry, type Level, type LevelsByItem } from '../src/index.ts';
import { leveled } from '../tournament/levels.ts';
import { MAPS, MAP_NAMES, SIX } from '../tournament/maps.ts';

const [US, FOE] = ['england', 'france'] as const;
const plain = MAPS.neighbours(1);
const on = (level: Level, items?: LevelsByItem): Game => leveled(plain, US, level, items);

/** Что у державы на старте по статьям: казна, склад, полки, науки сверх общих, отношения. */
function start(game: Game, power: string): unknown[] {
  const { stock, army, technology, diplomacy } = game.state.modules as unknown as { stock: StockState; army: ArmyState; technology: TechnologyState; diplomacy: DiplomacyState };
  const { money, lumber, castIron, grain, paper, cloth } = stock[power]!;
  return [
    money,
    [lumber, castIron, grain, paper, cloth],
    army.regiments.filter((r) => r.owner === power).map((r) => r.kind),
    technology[power]!.known.filter((id) => id !== 'diplomaticExpertise'),
    [...new Set(Object.values(diplomacy.relations[power]!))],
  ];
}
const NONE = [2500, [10, 10, 8, 6, 4], [], [], [0]];
const SMALL = [3750, [15, 15, 12, 9, 6], ['pikemen'], ['sawMill'], [10]];
const LARGE = [6000, [24, 24, 19, 14, 10], ['pikemen', 'pikemen', 'pikemen'], ['sawMill', 'landEnclosure', 'ironMining'], [20]];

test('Ъ26: пять уровней — фора одной стороне: на лёгких человеку, на трудных всем ботам', () => {
  const sides = Object.fromEntries(LEVEL_NAMES.map((level) => [level, [start(on(level), US), start(on(level), FOE)]]));
  assert.deepEqual(sides, { introductory: [LARGE, NONE], easy: [SMALL, NONE], normal: [NONE, NONE], hard: [NONE, SMALL], nearlyImpossible: [NONE, LARGE] });
  for (const p of SIX.slice(2)) assert.deepEqual(start(on('hard'), p), SMALL);
});

test('Ъ26: бот и правила хода уровня не знают: без записи о форе партия идёт так же', () => {
  const characters = byCountry(SIX);
  let game = on('nearlyImpossible');
  let blind: Game = { ...game, state: { ...game.state, settings: plain.state.settings } };
  const turn = (g: Game): Game => resolveTurn(g, SIX.flatMap((p): Order[] => bot(seenBy(g, p), p, characters[p]))).game;
  for (let n = 0; n < 15; n++) {
    [game, blind] = [turn(game), turn(blind)];
    assert.equal(JSON.stringify(game.state.modules), JSON.stringify(blind.state.modules), `ход ${n + 1}`);
  }
});

test('Ъ27: уровень задан до партии: приказа о нём нет, настройки за партию не меняются', () => {
  const game = on('easy');
  for (const order of ['level', 'difficulty', 'extra']) assert.equal(validate(game, { power: US, order, level: 'hard' }).ok, false);
  assert.deepEqual(resolveTurn(game, []).game.state.settings, game.state.settings);
  // Вторая фора поверх первой — ошибка, а не тихая замена.
  assert.throws(() => leveled(game, US, 'hard'), /уже задана/);
});

test('Ъ28: у каждой статьи может быть свой уровень, хоть в пользу другой стороны', () => {
  const items = ['money', 'goods', 'regiments', 'techs', 'relations'] as const;
  items.forEach((item, i) => {
    const mixed = on('normal', { [item]: 'introductory' });
    assert.deepEqual(start(mixed, US), NONE.map((none, k) => (k === i ? LARGE[k] : none)), item);
    assert.deepEqual(start(mixed, FOE), NONE, item);
  });
  const both = on('hard', { money: 'easy', techs: 'normal' });
  assert.deepEqual([start(both, US), start(both, FOE)], [[SMALL[0], ...NONE.slice(1)], [NONE[0], SMALL[1], SMALL[2], [], SMALL[4]]]);
});

test('приёмка 10г: на обычном уровне состояние на старте прежнее побайтно', () => {
  for (const map of MAP_NAMES) {
    const { grid, state } = MAPS[map](1);
    const { powers, startYear, modules } = state.settings;
    assert.equal(JSON.stringify(createGame(grid, atLevel({ powers, startYear, modules }, [US], 'normal'), state.seed).state), JSON.stringify(state), map);
  }
});
