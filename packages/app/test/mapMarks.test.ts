// Отметки поверх карты: что нарисовано, а чего нет. Строки SVG, без страницы.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart } from '../src/forceOrders.ts';
import { drawHover, drawMarks, drawWaiting, veilPath, type Art, type Marks } from '../src/mapMarks.ts';

const none: Marks = { picked: null, chosen: null, hints: [], orders: [] };
const picture = { x: 1, y: 1, width: 2, height: 2 };
/** Карта, на которой город — в клетке 7,7; фигура помнит, светится ли она. */
const art: Art = {
  portrait: (_, look) => ({ ...picture, image: look?.glow === false ? 'plain' : 'glowing' }),
  townGlow: (x, y) => (x === 7 && y === 7 ? { ...picture, image: 'town' } : null),
  foot: ({ x, y }) => ({ x, y, rx: 0.3, ry: 0.1, flat: true }),
  ghost: (_, from) => ({ ...picture, image: 'ghost', foot: { ...from, rx: 0.3, ry: 0.1, flat: true } }),
  outline: (cells) => `M${cells.map(({ x, y }) => `${x} ${y}`).join('L')}`,
};
const chosen = { x: 2, y: 2, owner: 'england', kind: 'builder' };

test('Отзыв автора: выбранный отряд светится вместо рамки; другая клетка обведена контуром, а не квадратом', () => {
  const own = drawMarks({ ...none, picked: '2,2', chosen }, 40, art);
  assert.ok(own.includes('glowing') && !own.includes('app-picked'));
  const away = drawMarks({ ...none, picked: '5,5', chosen }, 40, art);
  assert.ok(away.includes('glowing') && away.includes('M5 5') && !away.includes('<rect'));
  assert.ok(drawMarks({ ...none, picked: '7,7' }, 40, art).includes('town'));
});

test('Отзыв автора: под курсором отряд крупнее без сияния, город светится, пустая клетка — контур', () => {
  const cell = { x: 2, y: 2 };
  assert.ok(drawHover({ cell, figure: chosen }, { hints: [] }, 40, art).includes('plain'));
  assert.ok(!drawHover({ cell, figure: chosen }, { hints: [] }, 40, art).includes('M2 2'));
  assert.ok(drawHover({ cell: { x: 7, y: 7 }, figure: null }, { hints: [] }, 40, art).includes('town'));
  assert.ok(drawHover({ cell, figure: null }, { hints: [] }, 40, art).includes('M2 2'));
});

test('Отзыв автора: у перехода стрелки нет — ни на клетках выбора, ни после приказа', () => {
  const hint = drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'move' }] }, 40, art);
  assert.ok(hint.includes('app-hints') && !hint.includes('<circle'));
  for (const sign of ['move', 'march']) assert.equal(drawMarks({ ...none, orders: [{ from: { x: 1, y: 1 }, to: { x: 4, y: 1 }, sign, key: 'unit', names: ['a'] }] }, 40, art).match(/<circle/g)?.length, 1, 'только галочка');
  assert.ok(drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'road' }] }, 40, art).includes('<circle'));
});

test('Отзыв автора: пока выбирают место для работы, под курсором обведена только подходящая клетка', () => {
  const hints = [{ x: 3, y: 3, sign: 'improve' }, { x: 7, y: 7, sign: 'town' }];
  assert.equal(drawHover({ cell: { x: 2, y: 2 }, figure: chosen }, { hints }, 40, art), '');
  assert.equal(drawHover({ cell: { x: 7, y: 8 }, figure: null }, { hints }, 40, art), '');
  assert.ok(drawHover({ cell: { x: 3, y: 3 }, figure: chosen }, { hints }, 40, art).includes('M3 3'));
  const town = drawHover({ cell: { x: 7, y: 7 }, figure: null }, { hints }, 40, art);
  assert.ok(town.includes('M7 7') && !town.includes('<image'));
});

test('Отзыв автора: пока выбирают, куда послать, под курсором синим горит вся область или зона', () => {
  const cells = [{ x: 3, y: 3 }, { x: 4, y: 3 }];
  const lit = drawHover({ cell: { x: 4, y: 3 }, figure: null }, { hints: cells, zones: [{ cells }] }, 40, art);
  assert.ok(lit.includes('#8fdcff') && lit.includes('M3 3'));
});

test('Отзыв автора: у исследователя перечёркнуто то, где уже искали и пусто', () => {
  const marks = drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'prospect' }], barren: [{ x: 3, y: 3 }, { x: 4, y: 3 }] }, 40, art);
  assert.equal(marks.split('app-barren').length - 1, 2);
  assert.ok(!drawMarks(none, 40, art).includes('app-barren'));
});

test('Приказ отдан: галочка у каждого; силуэт и пунктир — только у выбранного и только если он уходит', () => {
  const order = { from: { x: 1, y: 1 }, to: { x: 2, y: 2 }, sign: 'improve', key: 'unit' as const, names: ['a'] };
  const plain = drawMarks({ ...none, orders: [order, { ...order, to: { x: 9, y: 9 } }] }, 40, art);
  assert.equal(plain.match(/app-done/g)?.length, 2);
  assert.ok(!plain.includes('app-ghost') && !plain.includes('app-trail'));
  const picked = drawMarks({ ...none, orders: [order], picked: '2,2', chosen, past: [order.from] }, 40, art);
  assert.ok(picked.includes('app-ghost') && picked.includes('app-trail'));
  assert.ok(!drawMarks({ ...none, orders: [order], picked: '2,2', chosen }, 40, art).includes('app-ghost'));
});

test('Кто ждёт приказа, тот отмечен: подставка на каждого, чужих и отсутствующих нет', () => {
  assert.equal(drawWaiting([chosen, { ...chosen, x: 4 }], 40, art).match(/stroke-opacity="1"/g)?.length, 2);
  assert.equal(drawWaiting([chosen], 40, { ...art, foot: () => null }), '');
});

test('Карта по кругу: расстояние, тень и пунктир проходят через край короткой стороной; плоская — как раньше', () => {
  const [a, b] = [{ x: 1, y: 2 }, { x: 138, y: 2 }];
  assert.equal(apart({ w: 140, wrap: true }, a, b), 3);
  assert.equal(apart({ w: 140, wrap: false }, a, b), 137);
  // Тень у обоих краёв ряда — одной полосой через шов.
  assert.equal(veilPath(['0,0', '9,0'], 1), 'M0 0h1v1h-1zM9 0h1v1h-1z');
  assert.ok(veilPath(['0,0', '9,0'], 1, 10).includes('M9 0h2v1h-2z'));
  // Корабль ушёл с 138-го столбца на 1-й: силуэт — сразу за краем, а не через всю карту.
  const sent = { ...none, picked: '1,2', chosen: { ...a, owner: 'england', kind: 'fleet' }, past: [b] };
  assert.ok(drawMarks({ ...sent, round: 140 }, 40, art).includes(`x="${(1 - 140) * 40}"`));
  assert.ok(!drawMarks(sent, 40, art).includes(`x="${(1 - 140) * 40}"`));
});

test('Отзыв автора: значок приказа — у ног фигуры, а не поверх картинки; корабль домой метит себя, а не город', () => {
  const at = { x: 7, y: 7 };
  // Корабль в порту нарисован у города: ватерлиния ниже и правее клетки столицы.
  const berth: Art = { ...art, foot: (c) => (c.kind === 'fleet' ? { x: 9, y: 8.5, rx: 0.7, ry: 0.1, flat: true } : null) };
  const home = drawMarks({ ...none, orders: [{ from: { x: 2, y: 2 }, to: at, sign: 'home', key: 'ships', names: ['s'], who: { owner: 'england', kind: 'fleet' } }] }, 40, berth);
  const [x, y] = home.match(/translate\(([\d.]+) ([\d.]+)\)/)!.slice(1).map(Number);
  assert.ok(x! > 9 * 40 && y! >= 8.5 * 40, 'значок у корабля, а не на городе');
  // Без фигуры — внизу клетки, ниже её середины.
  const low = drawMarks({ ...none, orders: [{ from: at, to: at, sign: 'road', key: 'unit', names: ['e'] }] }, 40, art);
  assert.ok(Number(low.match(/translate\([\d.]+ ([\d.]+)\)/)![1]) > 7.5 * 40);
});

test('П5, Г20: у дороги инженера рядом мелкие значки товаров, к которым она ведёт, в той же метке клетки', () => {
  const plain = drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'road' }] }, 40, art);
  const aimed = drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'road', goods: ['timber', 'wool'] }] }, 40, art);
  assert.equal((aimed.match(/<circle/g)?.length ?? 0) - (plain.match(/<circle/g)?.length ?? 0), 2);
  assert.equal(aimed.match(/class="at-1-1"/g)?.length, 1, 'прячутся под курсором вместе');
});
