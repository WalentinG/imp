// Подпись клетки под курсором: слова без страницы.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor } from '@imp/rules';
import { cellLabel, drawLabel } from '../src/cellLabel.ts';
import { seenOf } from '../src/draft.ts';
import { begin } from '../src/party.ts';
import { findWorld } from './world.ts';

test('Просьба автора: земля под курсором подписана — что это, что даёт и какой уровень; город, море и закрытая земля — нет', () => {
  const party = begin(findWorld(1), 'england');
  const board = viewFor(party.game, party.me);
  const seen = seenOf(party);
  const at = (code: string) => seen.board.cells.find((c) => c.code === code && !board.hidden.includes(`${c.x},${c.y}`) && !board.towns.some((t) => t.x === c.x && t.y === c.y))!;
  const label = (code: string, level = 0) => {
    const { x, y } = at(code);
    return cellLabel(seen, party.me, { ...board, levels: { [`${x},${y}`]: level } }, x, y);
  };
  assert.deepEqual(label('p', 2), { name: 'Пастбище', more: 'мясо · уровень 2' });
  assert.deepEqual(label('F'), { name: 'Лес', more: 'древесина' });
  assert.deepEqual(label('.'), { name: 'Равнина', more: '' });
  assert.equal(label('~'), null);
  const town = board.towns[0]!;
  assert.equal(cellLabel(seen, party.me, board, town.x, town.y), null);
  const { x, y } = at('F');
  assert.equal(cellLabel(seen, party.me, { ...board, hidden: [`${x},${y}`] }, x, y), null);
});

test('Подпись одного размера на экране при любом масштабе', () => {
  const size = (px: number): number => Number(/font-size="([\d.]+)"/.exec(drawLabel({ name: 'Лес', more: '' }, { x: 1, y: 1 }, 40, px))![1]) * (px / 40);
  assert.ok(Math.abs(size(20) - size(80)) < 0.1);
});
