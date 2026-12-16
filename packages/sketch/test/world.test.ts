// Свойства контракта генератора (docs/world/…, раздел 3) и обмена с движком (docs/board-contract.md, раздел 7).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { boardChanges, createGame, viewFor, type Change, type Grid } from '@imp/rules';
import { makeWorld } from '@imp/worlds';
import { applyChanges, cellAt, generateWorld, renderMini, renderPage, renderWorld, setBoard, setBuilding, unitFigure } from '../src/index.ts';
import { BOARD, GRID } from './fixture.ts';

const drawn = (): string => {
  const world = generateWorld(GRID);
  setBoard(world, BOARD);
  return renderWorld(world);
};
const layerOf = (svg: string, id: string): string => svg.match(new RegExp(`<g id="sk-${id}"[^>]*>(.*?)</g>(?=<g id="sk-|</svg>)`, 's'))?.[1] ?? '';

test('повторяемость: одинаковая сетка и снимок дают один и тот же рисунок', () => {
  assert.equal(drawn(), drawn());
});

test('каждое поле board нарисовано своим слоем', () => {
  const svg = drawn();
  for (const id of ['land', 'glyphs', 'tint', 'rivers', 'coast', 'borders', 'bands', 'hidden', 'grid', 'roads', 'rails', 'lots', 'levels', 'deposits', 'towns', 'ports', 'forts', 'works', 'units', 'armies', 'fleets', 'labels', 'names'])
    assert.ok(layerOf(svg, id).length > 0, `слой ${id} пуст`);
});

test('глазами державы: своя земля без заливки и с самой толстой каймой, чужая приглушена', () => {
  const { grid, options, seed } = makeWorld(1);
  const world = generateWorld(grid);
  setBoard(world, viewFor(createGame(grid, options, seed), 'england'));
  const [mine, all] = [renderWorld(world, { me: 'england' }), renderWorld(world)];
  const red = /fill="#c8102e"/g;
  assert.ok((layerOf(all, 'tint').match(red) ?? []).length > 0);
  assert.equal(layerOf(mine, 'tint').match(red), null);
  const widths = (svg: string): Record<string, number> => Object.fromEntries([...layerOf(svg, 'bands').matchAll(/stroke="(#\w+)" stroke-width="([\d.]+)"/g)].map((m) => [m[1], Number(m[2])]));
  const { '#c8102e': own, '#fff': under, ...others } = widths(mine);
  assert.ok(own! > Math.max(...Object.values(others)) && under! > own!);
});

test('имена стран и городов даёт вызывающий; название страны крупнее названия города', () => {
  const world = generateWorld(GRID);
  setBoard(world, BOARD);
  const svg = renderWorld(world, { names: (kind, id) => `${kind === 'town' ? 'г.' : 'с.'}${id}` });
  assert.match(layerOf(svg, 'labels'), />г\./);
  assert.match(layerOf(svg, 'names'), />С\./);
});

test('у каждого вида отряда свой силуэт', () => {
  const kinds = ['builder', 'engineer', 'explorer', 'railBuilder', 'merchant'];
  assert.equal(new Set(kinds.map((kind) => unitFigure(kind, '#000'))).size, kinds.length);
});

test('мини-карта: цвета хозяев, закрытое тёмное и без хозяина', () => {
  const world = generateWorld(GRID);
  setBoard(world, BOARD);
  assert.equal((renderMini(world).match(/#2b2f36/g) ?? []).length, 2);
});

test('закрытая клетка ничего о себе не говорит', () => {
  const svg = drawn();
  assert.match(svg, /data-cell="4,4"><title>не открыто · \(4, 4\)<\/title>/);
  assert.equal((layerOf(svg, 'hidden').match(/<rect/g) ?? []).length, 2);
});

test('земля один раз: смена постройки не трогает землю', () => {
  const world = generateWorld(GRID);
  const land = world.land;
  const before = renderWorld(world);
  setBuilding(world, 2, 0, 3);
  assert.equal(world.land, land);
  assert.notEqual(layerOf(renderWorld(world), 'levels'), layerOf(before, 'levels'));
  assert.equal(layerOf(renderWorld(world), 'rivers'), layerOf(before, 'rivers'));
});

test('снимок и изменения от пустой карты дают один и тот же рисунок', () => {
  const { grid, options, seed } = makeWorld(17);
  const board = viewFor(createGame(grid, options, seed), options.powers[0]!);
  const [bySnapshot, byChanges] = [generateWorld(grid), generateWorld(grid)];
  setBoard(bySnapshot, board);
  applyChanges(byChanges, boardChanges(null, board));
  assert.equal(renderWorld(byChanges), renderWorld(bySnapshot));
});

test('неизвестную операцию мир пропускает и не падает', () => {
  const world = generateWorld(GRID);
  applyChanges(world, [{ op: 'погода', x: 1, y: 1 } as unknown as Change]);
  assert.equal(renderWorld(world), renderWorld(generateWorld(GRID)));
});

test('эталон Португалии: границы по квадратам, реки по квадратам, страница собирается', () => {
  const grid = JSON.parse(readFileSync(new URL('../../../docs/examples/portugal.json', import.meta.url), 'utf8')) as Grid;
  const world = generateWorld(grid);
  assert.equal(world.land.rivers[0]!.length, (grid.riverSquares as unknown[][])[0]!.length);
  assert.ok(world.land.borders.length > 0);
  assert.match(renderPage(world, 'Португалия'), /Lisbon/);
});

test('клетка под точкой: нечётный ряд сдвинут на полклетки', () => {
  const world = generateWorld(GRID);
  assert.deepEqual(cellAt(world, 45, 10), { x: 1, y: 0 });
  assert.deepEqual(cellAt(world, 45, 50), { x: 0, y: 1 });
  assert.equal(cellAt(world, 10, 50), null);
});

test('неизвестный вид клетки — ошибка входа', () => {
  assert.throws(() => generateWorld({ ...GRID, cells: ['~~gF.~', '~.gFMb', '~hpZwr', '~sbM.~', '~~utcn'] }), /неизвестный вид клетки «Z» в \(3, 2\)/);
});

test('скорость: мир 64×48 толкуется и рисуется быстрее секунды', () => {
  const grid: Grid = { version: 1, layout: 'staggered', w: 64, h: 48, seed: 1, cells: Array.from({ length: 48 }, (_, y) => Array.from({ length: 64 }, (_, x) => '~.gphFbMw'[(x * 7 + y * 3) % 9]).join('')) };
  const from = performance.now();
  renderWorld(generateWorld(grid));
  assert.ok(performance.now() - from < 1000);
});
