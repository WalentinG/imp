import assert from 'node:assert/strict';
import test from 'node:test';
import { courseOf } from '../src/mapFlight.ts';

const [W, H] = [1200, 800];
/** Камера, у которой клетка `x`,`y` посередине окна. */
const over = (x: number, y: number, cell = 50) => ({ left: W / 2 - x * cell, top: H / 2 - y * cell, cell });

test('Близко карта едет плавно: трогается и встаёт мягко, приходит точно', () => {
  const course = courseOf(over(20, 20), over(30, 20, 36), W, H, 0)!;
  assert.deepEqual(course.step(0), { at: over(20, 20), haze: 0 });
  assert.deepEqual(course.step(course.time), { at: over(30, 20, 36), haze: 0 });
  // Цель идёт по экрану к середине и назад не ходит; самый большой шаг — не в начале и не в конце.
  const spots = Array.from({ length: 21 }, (_, n) => course.step((course.time * n) / 20)).map(({ at, haze }) => (assert.equal(haze, 0), at.left + 30 * at.cell));
  const steps = spots.slice(1).map((x, n) => spots[n]! - x);
  assert(steps.every((s) => s > -1e-6));
  assert(steps[0]! < steps[10]! / 3 && steps[19]! < steps[10]! / 3);
});

test('Далеко карта прыгает под дымкой, а на виду сдвигается чуть-чуть', () => {
  const [from, to] = [over(20, 20), over(90, 20, 36)];
  const course = courseOf(from, to, W, H, 0)!;
  assert(course.time < 700);
  let last = course.step(0);
  for (let ms = 4; ms <= course.time + 4; ms += 4) {
    const next = course.step(ms);
    if (Math.abs(next.at.left - last.at.left) > 60 || next.at.cell !== last.at.cell) assert.equal(next.haze, 1);
    last = next;
  }
  assert.deepEqual(last, { at: to, haze: 0 });
});

test('По кругу карта едет в ближнюю сторону; ехать некуда — пути нет', () => {
  const course = courseOf(over(2, 20), over(98, 20), W, H, 100)!;
  assert.equal(course.step(course.time).at.left, over(-2, 20).left);
  assert.equal(courseOf(over(2, 20), over(2, 20), W, H, 100), null);
  assert.equal(courseOf(over(2, 20), over(102, 20), W, H, 100), null);
});
