// Новый Свет у бота: свод «Соперники», Ъ40–Ъ43 и приёмка 10д, пункт 1. Замер — node tournament/colonies.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, seenBy, type Game, type GameEvent, type PowerId } from '@imp/rules';
import type { Bought } from '@imp/rules/modules/civilians';
import type { Colonized } from '@imp/rules/modules/politics';
import { tribesOnMap } from '@imp/rules/modules/politics';
import { newWorld } from '../../rules/test/newWorld.ts';
import { thin } from '../../rules/test/tribes.ts';
import { PLAIN, bot, byCountry, type Character } from '../src/index.ts';
import { landed } from '../src/bot/estates.ts';
import { hidden, preyOf, scouting } from '../src/bot/overseas.ts';
import { MAPS, SIX } from '../tournament/maps.ts';
import { raids } from '../tournament/newWorld.ts';
import { play } from '../tournament/play.ts';

// Числа, с которыми видно каждое правило: берут земли только «Испания», дружат «Голландия» и «Португалия», остальные Новый Свет не ищут.
// В игре берут все (Ъ43) — это проверяет character.test.ts. «Голландия» здесь с двумя племенами: с одним она у ближнего племени перебивает «Португалию», и к 200-му ходу колоний нет.
const numbers: Readonly<Record<string, Partial<Character>>> = { spain: { cortes: 2 }, holland: { tribes: 2 } };
const cast: Readonly<Record<PowerId, Character>> = Object.fromEntries(Object.entries(byCountry(SIX)).map(([p, c]) => [p, { ...c, cortes: 0, ...numbers[p] }]));
const colonies: Colonized[] = [];
const taken: { power: PowerId; from: string | null }[] = [];
const refused: GameEvent[] = [];
const bought: Bought[] = [];
/** Каждый десятый ход партии: на них сверяются решения по увиденному и по полной партии. */
const turns: Game[] = [];
/** Кто хоть раз держал область за морем. */
const raiders = new Set<PowerId>();
let early: Game | undefined;
/** Пока воюющий флот сам не открыл чужих берегов. */
let fresh: Game | undefined;
/** На этой карте у племени одни столица и твердыня, обычных областей нет, поэтому гарнизоны убавлены: проверяем решения бота, а не силу племён.
 * Три партии по 200 ходов на все тесты: шесть ботов «по стране» на карте с Новым Светом. С Ъ55 победа часто раньше, чем первая колония, поэтому партия не одна. */
const parties = [5, 8, 11].map((seed) => play(thin(newWorld(seed), 2), (power) => (game, p) => bot(game, p, cast[power]), 200, (events, before) => {
  if (before.state.turn === 10) fresh ??= before;
  if (before.state.turn === 40) early ??= before;
  if (before.state.turn % 10 === 0) turns.push(before);
  for (const p of SIX) if (landed(before, p)) raiders.add(p);
  bought.push(...events.filter((e) => e.type === 'civilians/bought').map((e) => e.data as Bought));
  // Й44: колония, перешедшая с присоединённым хозяином, — не своя.
  const held = (before.state.modules.politics as { colonies: object }).colonies;
  colonies.push(...events.filter((e) => e.type === 'politics/colonized').map((e) => e.data as Colonized).filter(({ tribe }) => !(tribe in held)));
  taken.push(...raids(events, before));
  refused.push(...events.filter((e) => e.type === 'engine/orderRejected' || e.type === 'stock/refused'));
}));
const played = parties[0]!;

test('Ъ40: на карте без Нового Света числа о племенах ничего не меняют', () => {
  let game = MAPS.islands(1);
  for (let turn = 0; turn < 30; turn++) {
    const orders = SIX.flatMap((p) => bot(seenBy(game, p), p, PLAIN));
    assert.deepEqual(SIX.flatMap((p) => bot(seenBy(game, p), p, { ...PLAIN, tribes: 2, cortes: 2 })), orders);
    game = resolveTurn(game, orders).game;
  }
});

test('Ъ41: кому нужен Новый Свет, тот открывает его море купцом; остальные не ищут', () => {
  assert.ok(early);
  assert.deepEqual(['holland', 'portugal', 'spain'].map((p) => scouting(seenBy(early!, p), p)), [false, false, false]);
  assert.equal(scouting(seenBy(early!, 'sweden'), 'sweden'), true);
});

test('Ъ41: кто Новый Свет не ищет, не принимает закрытую землю за ничью и десант туда не шлёт', () => {
  for (const p of ['england', 'france', 'sweden']) {
    const seen = seenBy(fresh!, p);
    const { shut } = preyOf(seen, p, cast[p]!);
    const dark = [...seen.board.provinces].filter(([, { cells }]) => cells.every((c) => hidden(seen, p).has(c))).map(([id]) => id);
    assert.ok(dark.length > 0, p);
    assert.ok(dark.every(shut), p);
  }
});

test('Ъ42: колонии берут только те, кому характер велит дружить с племенами', () => {
  assert.ok(colonies.length > 0);
  for (const { power } of colonies) assert.ok(cast[power]!.tribes > 0, power);
});

test('Ъ43: земли племён без войны берёт с моря только «Кортес», и только у стольких первых племён карты, сколько велит число', () => {
  const share = tribesOnMap(played.game.state.settings).slice(0, cast.spain!.cortes);
  assert.ok(taken.length > 0);
  for (const { power, from } of taken) assert.deepEqual([power, share.includes(from!)], ['spain', true]);
});

test('Ъ44, Ъ45: землю за морем покупают только те, кто дружит с племенами или уже взял там область', () => {
  assert.ok(bought.length > 0);
  for (const { power } of bought) assert.ok(cast[power]!.tribes > 0 || raiders.has(power), power);
});

test('Ъ4: и на карте с Новым Светом на увиденном и на полной партии приказы одни и те же', () => {
  for (const game of turns) for (const p of SIX) assert.deepEqual(bot(game, p, cast[p]), bot(seenBy(game, p), p, cast[p]), `ход ${game.state.turn}, ${p}`);
});

test('10д: за 200 ходов на карте с Новым Светом правила не отклонили ни одного приказа и склад ни в чём не отказал', () => {
  assert.deepEqual(refused.map((e) => e.data), []);
});
