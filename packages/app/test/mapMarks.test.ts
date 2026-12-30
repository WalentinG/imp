// Отметки поверх карты: что нарисовано, а чего нет. Строки SVG, без страницы.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart } from '../src/forceOrders.ts';
import { squares } from '../src/mapSquares.ts';
import { warMode } from '../src/warMode.ts';
import { drawHover, drawMarks, drawWaiting, veilPath, type Art, type Marks } from '../src/mapMarks.ts';

const none: Marks = { picked: null, chosen: null, hints: [], orders: [] };
const picture = { x: 1, y: 1, width: 2, height: 2 };
/** Карта, на которой город — в клетке 7,7; фигура помнит, светится ли она. */
const art: Art = {
  portrait: (_, look) => ({ ...picture, image: look?.glow === false ? 'plain' : 'glowing' }),
  frames: () => null,
  townGlow: (x, y) => (x === 7 && y === 7 ? { ...picture, image: 'town' } : null),
  houseGlow: (x, y) => (x === 4 && y === 4 ? { ...picture, image: 'houses' } : null),
  foot: ({ x, y }) => ({ x, y, rx: 0.3, ry: 0.1, flat: true }),
  ghost: (_, from) => ({ ...picture, image: 'ghost', foot: { ...from, rx: 0.3, ry: 0.1, flat: true } }),
  outline: (cells) => `M${cells.map(({ x, y }) => `${x} ${y}`).join('L')}`,
};
const chosen = { x: 2, y: 2, owner: 'england', kind: 'builder' };

test('Отзыв автора: выбранный отряд светится вместо рамки; другая клетка — в ровном квадрате', () => {
  const own = drawMarks({ ...none, picked: '2,2', chosen }, 40, art);
  assert.ok(own.includes('glowing') && !own.includes('app-picked'));
  const away = drawMarks({ ...none, picked: '5,5', chosen }, 40, art);
  assert.ok(away.includes('glowing') && away.includes('app-picked') && away.includes(squares([{ x: 5, y: 5 }], 40)));
  assert.ok(drawMarks({ ...none, picked: '7,7' }, 40, art).includes('town'));
});

test('Отзыв автора: под курсором отряд крупнее без сияния, город светится, пустая клетка — тонкий квадрат', () => {
  const cell = { x: 2, y: 2 };
  assert.ok(drawHover({ cell, figure: chosen }, { hints: [] }, 40, art).includes('plain'));
  assert.ok(!drawHover({ cell, figure: chosen }, { hints: [] }, 40, art).includes('app-cell'));
  assert.ok(drawHover({ cell: { x: 7, y: 7 }, figure: null }, { hints: [] }, 40, art).includes('town'));
  assert.ok(drawHover({ cell, figure: null }, { hints: [] }, 40, art).includes('app-cell'));
  const built = { x: 4, y: 4 };
  for (const hints of [[], [built]]) assert.ok(drawHover({ cell: built, figure: null }, { hints }, 40, art).includes('houses'));
  assert.ok(drawHover({ cell: built, figure: null }, { hints: [] }, 40, art).includes('app-cell'));
});

test('Отзыв автора: на карте нет значков — ни на клетках выбора, ни после приказа, ни у спящего — и нет рамок на клетках работы; у порта стоят сваи', () => {
  const hints = ['move', 'road', 'improve', 'grain', 'no:port'].map((sign, x) => ({ x, y: 1, sign }));
  const order = { from: { x: 1, y: 1 }, to: { x: 4, y: 1 }, sign: 'improve', key: 'unit' as const, names: ['a'] };
  const drawn = drawMarks({ ...none, hints, orders: [order], sleeping: [chosen] }, 40, art);
  assert.ok(!drawn.includes('app-hints') && !drawn.includes('#fffbe8') && drawn.includes('app-nap') && !drawn.includes('<circle') && !drawn.includes('app-pier'));
  assert.ok(drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'port' }] }, 40, art).includes('app-pier'));
});

test('Отзыв автора: квадраты ровные, соседние клетки — одна фигура без линии между ними', () => {
  assert.equal(squares([{ x: 0, y: 0 }], 10), 'M0 0h5M0 10h5M5 0h5M5 10h5M0 0v10M10 0v10');
  const two = squares([{ x: 0, y: 0 }, { x: 1, y: 0 }], 10);
  assert.ok(!two.includes('M10 0v10') && two.includes('M20 0v10'));
  // Ряды кладкой: у клетки ниже общая с верхней только половина стороны.
  const wall = squares([{ x: 0, y: 0 }, { x: 0, y: 1 }], 10);
  assert.ok(wall.includes('M0 10h5') && !wall.includes('M5 10h5') && wall.includes('M10 10h5'));
});

test('Отзыв автора: пока выбирают место для работы, под курсором голубым — только подходящая клетка', () => {
  const hints = [{ x: 3, y: 3, sign: 'improve' }, { x: 7, y: 7, sign: 'town' }];
  for (const cell of [{ x: 2, y: 2 }, { x: 7, y: 8 }]) assert.ok(!drawHover({ cell, figure: chosen }, { hints }, 40, art).includes('app-hover'));
  assert.ok(drawHover({ cell: { x: 3, y: 3 }, figure: chosen }, { hints }, 40, art).includes('app-hover'));
  const town = drawHover({ cell: { x: 7, y: 7 }, figure: null }, { hints }, 40, art);
  assert.ok(town.includes('app-hover') && !town.includes('<image'));
});

test('Отзыв автора: пока выбирают, куда послать, под курсором синим горит вся область или зона', () => {
  const cells = [{ x: 3, y: 3 }, { x: 4, y: 3 }];
  const lit = drawHover({ cell: { x: 4, y: 3 }, figure: null }, { hints: cells, zones: [{ cells }] }, 40, art);
  assert.ok(lit.includes('#a9e4ff') && lit.includes('M3 3'));
});

test('Отзыв автора: где уже искали и пусто — брошенный шурф', () => {
  const marks = drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'prospect' }], barren: [{ x: 3, y: 3 }, { x: 4, y: 3 }] }, 40, art);
  assert.equal(marks.split('app-barren').length - 1, 2);
  assert.ok(!drawMarks(none, 40, art).includes('app-barren'));
});

test('Приказ отдан: силуэт и пунктир — только у выбранного и только если он уходит', () => {
  const order = { from: { x: 1, y: 1 }, to: { x: 2, y: 2 }, sign: 'improve', key: 'unit' as const, names: ['a'] };
  const plain = drawMarks({ ...none, orders: [order, { ...order, to: { x: 9, y: 9 } }] }, 40, art);
  assert.ok(!plain.includes('app-ghost') && !plain.includes('app-trail'));
  const picked = drawMarks({ ...none, orders: [order], picked: '2,2', chosen, past: [order.from] }, 40, art);
  assert.ok(picked.includes('app-ghost') && picked.includes('app-trail'));
  assert.ok(!drawMarks({ ...none, orders: [order], picked: '2,2', chosen }, 40, art).includes('app-ghost'));
});

test('Отзыв автора: военный режим — приказ войску шевронами, атака красная, морем через один; в мирном их нет; у отряда и флота шевронов нет', () => {
  const order = { from: { x: 1, y: 1 }, to: { x: 5, y: 1 }, sign: 'march', key: 'regiments' as const, names: ['a'] };
  const drawn = (more: object, war = true) => drawMarks({ ...none, war, orders: [{ ...order, ...more }] }, 40, art);
  assert.ok(drawn({}).includes('app-move') && drawn({}).includes('#f0b429') && !drawn({}).includes('stroke-dasharray'));
  const count = (text: string) => text.split('<path transform').length - 1;
  assert.ok(drawn({ sign: 'attack' }).includes('#d32a18') && count(drawn({ sign: 'attack', sea: true })) < count(drawn({ sign: 'attack' })));
  assert.ok(!drawn({}, false).includes('app-move') && !drawMarks({ ...none, orders: [order] }, 40, art).includes('app-move'));
  for (const more of [{ key: 'unit' }, { key: 'ships' }, { to: order.from }]) assert.ok(!drawn(more).includes('app-move'));
});

test('Отзыв автора: красная стрела чужой высадки — только в военном режиме, якорь — всегда', () => {
  const landings = [{ foe: 'spain', province: 3, mine: true, at: { x: 1, y: 1 }, town: { x: 6, y: 1 }, ships: 2, fire: 5, room: 4 }] as unknown as NonNullable<Marks['landings']>;
  const [calm, war] = [drawMarks({ ...none, landings }, 40, art), drawMarks({ ...none, landings, war: true }, 40, art)];
  assert.ok(calm.includes('app-landing') && !calm.includes('app-move'));
  assert.ok(war.includes('app-landing') && war.includes('app-move') && war.includes('#c22d1f') && war.includes('stroke-dasharray'));
});

test('Отзыв автора: бой прошлого хода на карте — только в военном режиме', () => {
  const spot = { cells: [{ x: 3, y: 3 }], at: { x: 3, y: 3 }, sign: { x: 3, y: 3 }, hit: true, won: false, battle: { attacker: 'spain' } };
  const battles = [spot] as unknown as NonNullable<Marks['battles']>;
  assert.ok(!drawMarks({ ...none, battles }, 40, art).includes('app-battle'));
  assert.ok(drawMarks({ ...none, battles, war: true }, 40, art).includes('app-battle'));
});

test('Отзыв автора: выбрано войско — области не обведены вторым контуром, под курсором область горит', () => {
  const zones = [{ cells: [{ x: 3, y: 3 }] }];
  assert.ok(!drawMarks({ ...none, chosen: { ...chosen, kind: 'army' }, zones }, 40, art).includes('app-hints'));
  assert.ok(drawMarks({ ...none, chosen: { ...chosen, kind: 'fleet' }, zones }, 40, art).includes('app-hints'));
  assert.ok(drawHover({ cell: { x: 3, y: 3 }, figure: null }, { hints: zones[0]!.cells, zones }, 40, art).includes('app-hover'));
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

test('Отзыв автора: военный режим — только во время войны игрока: войско, флот или столица; в мире и при чужой войне его нет', () => {
  const wars: [string, string][] = [['france', 'portugal']];
  for (const [kind, capital] of [['army', false], ['fleet', false], [undefined, true]] as const) {
    assert.ok(warMode(wars, 'portugal', kind, capital));
    assert.ok(!warMode([], 'portugal', kind, capital) && !warMode(wars, 'spain', kind, capital));
  }
  assert.ok(!warMode(wars, 'portugal', 'builder', false) && !warMode(wars, 'portugal', undefined, false));
});
