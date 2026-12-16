// Горы как стена: свод «Честная карта», Ь47. Карта — полоска в одну или две строки.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { borders, buildBoard, coastTouches, seaZones, type Board } from '../src/board/index.ts';

const strip = (cells: string[], provinces: string[]): Board => buildBoard({ version: 1, layout: 'staggered', w: cells[0]!.length, h: cells.length, seed: 1, cells, provinces });
/** Зона моря у клетки x, y. */
const zoneAt = (board: Board, x: number, y: number): number => seaZones(board).zoneOf.get(y * board.w + x)!;

test('Ь47: области граничат, только если есть пара соседних клеток суши без гор по обе стороны', () => {
  assert.equal(borders(strip(['ggMgg'], ['11122']), 1, 2), false); // гора с одной стороны
  assert.equal(borders(strip(['gMMgg'], ['11222']), 1, 2), false); // горы с обеих
  assert.equal(borders(strip(['ggMgg'], ['11222']), 1, 2), false);
  // Одна открытая пара пропускает: в верхней строке гора, в нижней равнина.
  const gap = strip(['gMgg', 'gggg'], ['1122', '1122']);
  assert.deepEqual([borders(gap, 1, 2), borders(gap, 2, 1)], [true, true]);
  // Гора внутри области границе не мешает.
  assert.equal(borders(strip(['Mgggg'], ['11122']), 1, 2), true);
});

test('Ь47: высадиться можно, только если у берега зоны есть клетка области без гор', () => {
  const wall = strip(['~Mg~'], ['0110']);
  assert.equal(coastTouches(wall, 1, zoneAt(wall, 0, 0)), false); // к морю слева выходит гора
  assert.equal(coastTouches(wall, 1, zoneAt(wall, 3, 0)), true);
  const closed = strip(['~MgM~'], ['01110']);
  assert.deepEqual([coastTouches(closed, 1, zoneAt(closed, 0, 0)), coastTouches(closed, 1, zoneAt(closed, 4, 0))], [false, false]); // весь берег в горах
});
