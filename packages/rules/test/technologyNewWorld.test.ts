// Науки Нового Света: правила Й46–Й49 свода «Новый Свет», раздел 8. Карта — test/tribes.ts, без Нового Света — Португалия.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TechId } from '../src/content/index.ts';
import { validate, type Game } from '../src/index.ts';
import { at, civ, patch, research, solo } from './helpers.ts';
import { tribes } from './tribes.ts';

const P = 'portugal';
const why = (game: Game, id: TechId, power = P): string | null => {
  const verdict = validate(game, research({ [id]: 0 }, power));
  return verdict.ok ? null : verdict.reason;
};
/** Португалия уже открыла эти клетки. */
const seeing = (game: Game, ...xy: [number, number][]): Game => patch(game, 'civilians', { ...civ(game), seen: { ...civ(game).seen, [P]: xy.map(([x, y]) => at(game, x, y)).sort((a, b) => a - b) } });

/** Товар → где он на карте и какая прежняя наука его ждёт. */
const WAITING = [
  ['cotton', [8, 2], 'cottonWeaving'],
  ['sugarCane', [1, 2], 'sugarRefining'],
  ['tobacco', [6, 4], 'cigarProduction'],
  ['furs', [1, 0], 'hatProduction'],
] as const;

test('Й46: науку «НС» изучают, когда держава сама открыла клетку с этим товаром', () => {
  for (const [good, [x, y], id] of WAITING) {
    assert.equal(why(tribes(), id), `для ${id} сначала нужно найти в Новом Свете: ${good}`);
    const game = seeing(tribes(), [x, y]);
    assert.equal(why(game, id), null, id);
    assert.notEqual(why(game, id, 'spain'), null, id); // чужое открытие не помогает
    for (const [, , other] of WAITING) if (other !== id) assert.notEqual(why(game, other), null, `${good} → ${other}`);
  }
  assert.equal(why(tribes(), 'sawMill'), null); // у остальных наук условия нет
  // У14: науку, известную с начала, искать не надо.
  assert.equal(why(tribes({ technology: { known: ['sugarRefining', 'landEnclosure'] } }), 'apprenticeWorkers'), null);
});

test('Й47: на карте без Нового Света условия «НС» не действуют', () => {
  for (const [, , id] of WAITING) assert.equal(why(solo(), id), null, id);
});
