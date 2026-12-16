// Ь21: цена старта. Маленькие карты — одна полоса суши в море, счёт руками — в комментариях.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBoard, type Board } from '@imp/rules/board';
import { pathsOf } from '../src/paths.ts';
import { cellValue, landValue, priceStart, seaSides, type Realm } from '../src/price.ts';
import { worlds } from './maps.ts';

/** Полоса: клетки `cells` с номерами областей `provinces`, вокруг море. Клетка i полосы — номер w + 1 + i. */
function stripe(cells: string, provinces: string, rivers: [number, number][][] = []): Board {
  const w = cells.length + 2;
  return buildBoard({
    version: 1, layout: 'staggered', w, h: 3, seed: 1, rivers,
    cells: ['~'.repeat(w), `~${cells}~`, '~'.repeat(w)],
    provinces: ['0'.repeat(w), `0${provinces}0`, '0'.repeat(w)],
  });
}
const realm = (board: Board, name: string, capital: number, provinces: number[], power = true): Realm => ({ name, power, provinces, capital: board.w + 1 + capital });
const close = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 0.01, `${a}, а руками ${b}`);

test('Ь21а: клетка стоит цену сырья × средний уровень', () => {
  assert.deepEqual([...'phFrs.'].map((code) => cellValue(code)), [250, 250, 250, 250, 100, 0]);
});

test('Ь21б: еда стоит $100, как сырьё', () => assert.equal(cellValue('g'), 250));

test('Ь21в: руда есть — 250, нет — 0, номер партии не выбран — половина', () => {
  for (const code of 'bMw') assert.deepEqual([cellValue(code, true), cellValue(code, false), cellValue(code)], [250, 0, 125]);
});

test('Ь21г: путь — ходы инженера от столицы или от порта, холмы 2, горы 3; клетка × 10 / (10 + путь)', () => {
  const board = stripe('.gFhsgM', '1112222');
  const { ports, turns } = pathsOf(board, [1, 2], board.w + 1);
  // Порт второй области — на кустарнике: на холмах нельзя, а пашня правее лишь не хуже.
  assert.deepEqual(ports, [board.w + 1, board.w + 5]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((i) => turns.get(board.w + 1 + i)), [0, 1, 2, 4, 5, 6, 9]);
});

test('Ь21д: рыба — $100 за клетку воды у столицы и у порта каждой области, со скидкой за путь', () => {
  const board = stripe('...', '122');
  // У столицы 5 клеток моря; лучший порт второй области — правый край, тоже 5, но дорогой до него 2 хода: 500 × 10 / 12.
  close(landValue(board, realm(board, 'a', 0, [1, 2])), 500 + 5000 / 12);
  // Река на клетке порта — тоже вода.
  const river = stripe('...', '122', [[[3, 1], [4, 1]]]);
  close(landValue(river, realm(river, 'a', 0, [1, 2])), 500 + 6000 / 12);
});

test('Ь21е: +3 за каждую сторону, где у моря не меньше двух клеток', () => {
  const board = stripe('....', '1111');
  // Север и юг — по четыре клетки, запад и восток — по одной.
  assert.equal(seaSides(board, realm(board, 'a', 0, [1])), 2);
  close(priceStart(board, [realm(board, 'a', 0, [1])]).powers.a!.sea, 6);
});

test('Ь21ж, Ь21з: держава через сухую границу −6, её столица ближе восьми шагов — ещё −3', () => {
  const near = stripe('..........', '1111122222');
  const rivals = (a: number, b: number): number => priceStart(near, [realm(near, 'a', a, [1]), realm(near, 'b', b, [2])]).powers.a!.rivals;
  assert.equal(rivals(0, 9), -6);
  assert.equal(rivals(1, 9), -6);
  assert.equal(rivals(2, 9), -9);
  const apart = stripe('..~..', '11022');
  assert.equal(priceStart(apart, [realm(apart, 'a', 0, [1]), realm(apart, 'b', 4, [2])]).powers.a!.rivals, 0);
});

test('Ь21и: малая страна через сухую границу +8, поровну на всех соседних с ней держав', () => {
  const board = stripe('......', '112233');
  const both = priceStart(board, [realm(board, 'a', 0, [1]), realm(board, 'b', 4, [3]), realm(board, 'm', 2, [2], false)]).powers;
  assert.deepEqual([both.a!.minors, both.b!.minors], [4, 4]);
  assert.equal(priceStart(board, [realm(board, 'a', 0, [1]), realm(board, 'm', 2, [2], false)]).powers.a!.minors, 8);
});

test('Ь21к: +5 за каждую область', () => {
  const board = stripe('......', '112233');
  assert.equal(priceStart(board, [realm(board, 'a', 0, [1, 2, 3])]).powers.a!.provinces, 15);
});

test('Ь21: цена маленькой карты сходится со счётом руками', () => {
  // Держава a: столица, пашня, лес; держава b: столица, гора.
  const board = stripe('.gF.M', '11122');
  const { powers, spread } = priceStart(board, [realm(board, 'a', 0, [1]), realm(board, 'b', 3, [2])]);
  // a: 500 рыба + 250 × 10/11 + 250 × 10/12 = 935,61. b: 400 рыба + 125 × 10/13 = 496,15. Средняя 715,88.
  close(powers.a!.land, 130.693);
  close(powers.b!.land, 69.307);
  // Каждой: +6 море, −9 сосед рядом, +5 область.
  close(powers.a!.total, 132.693);
  close(powers.b!.total, 71.307);
  close(spread, 61.386 / 132.693);
});

test('Ь2: отчёт мира — цена шести держав; земля в среднем 100 очков', () => {
  for (const { report, options } of worlds) {
    const prices = Object.values(report.powers);
    assert.deepEqual(Object.keys(report.powers), options.powers);
    close(prices.reduce((sum, p) => sum + p.land, 0) / 6, 100);
    assert.ok(report.spread > 0 && report.spread < 1);
  }
});

test('Ь48: граница, закрытая горами, в Ь21ж и Ь21з не считается', () => {
  const rivals = (cells: string): number => {
    const board = stripe(cells, '111222');
    return priceStart(board, [realm(board, 'a', 0, [1]), realm(board, 'b', 5, [2])]).powers.a!.rivals;
  };
  assert.deepEqual([rivals('......'), rivals('..M...'), rivals('...M..')], [-9, 0, 0]);
});
