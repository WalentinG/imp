// Яма и выход из неё: свод «Соперники», Ъ52–Ъ54.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '@imp/rules';
import { bot } from '../src/index.ts';
import { homeOf, neighboursOf } from '../src/bot/parts.ts';
import { signsOf, stageOf } from '../src/bot/stance.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withStock } from './state.ts';

const [US, FOE] = ['portugal', 'spain'];
const base = withStock(MAPS.border(1), US, { grain: 100 });
const home = homeOf(base, US);
const { owners } = base.state.modules.politics as { owners: Record<number, string> };
const warring = (game: Game): Game => patch(game, 'diplomacy', { wars: [[US, FOE].sort()] });
/** Враг в соседней со столицей области: она уже его. */
const gate = neighboursOf(base.board, home).find((p) => owners[p] === US)!;
const invaded = (ours: number, theirs: number): Game =>
  warring(withArmy(patch(base, 'politics', { owners: { ...owners, [gate]: FOE } }), troops(US, home, ours), troops(FOE, gate, theirs, 'culverin')));

test('Ъ52: положение — функция партии: одно и то же состояние даёт одно и то же, и мелочь склада его не меняет', () => {
  assert.equal(stageOf(base, US), 'growth');
  const poor = withStock(base, US, { money: 700, lumber: 0 });
  assert.deepEqual([stageOf(base, US), stageOf(poor, US)], ['growth', 'growth']);
});

test('Ъ53: признаки ямы — столицу возьмут, потеряна стартовая область при враге не слабее, еды меньше чем на три хода нехватки', () => {
  assert.deepEqual(signsOf(invaded(1, 9), US), ['capital', 'land']);
  assert.deepEqual(signsOf(invaded(12, 1), US), []);
  assert.deepEqual(signsOf(invaded(9, 9), US).includes('land'), true);
  const hungry = withArmy(withStock(base, US, { grain: 2, meat: 0, fish: 0 }), troops(US, home, 8));
  assert.deepEqual(signsOf(hungry, US), ['food']);
});

test('Ъ54: под угрозой столицы бот просит мира, набирает полки сразу на весь склад и не платит науке', () => {
  const stock = { cloth: 9, lumber: 9, castIron: 9, bronze: 0, money: 5000 };
  const order = (game: Game, name: string) => bot(withStock(game, US, stock), US).find((o) => o.order === name);
  const siege = invaded(1, 9);
  assert.equal(order(siege, 'enlist')?.count, 3); // четвёртый крестьянин остаётся
  assert.equal(order(siege, 'peace')?.to, FOE);
  const paid = Object.values((order(siege, 'research')?.plan ?? {}) as Record<string, number>);
  assert.ok(paid.every((n) => n === 0));
  assert.ok(Object.values((order(base, 'research')?.plan ?? {}) as Record<string, number>).some((n) => n > 0));
});
