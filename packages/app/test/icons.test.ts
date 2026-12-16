import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS, LINE, MISSIONS, SHIPS, UNIT_KINDS, WORKER_LEVELS } from '@imp/rules/content';
import { ICONS } from '../src/icons.ts';

test('Иконки: на листе 7 × 10 есть каждый товар, отряд, рабочий, род войск, представительство и класс корабля', () => {
  assert.equal(new Set(ICONS).size, 66);
  const names: readonly string[] = ICONS;
  for (const name of [...GOODS, ...UNIT_KINDS, ...WORKER_LEVELS, ...MISSIONS, ...LINE.map((arm) => `arm:${arm}`), ...Object.values(SHIPS).map((s) => `ship:${s.class}`)]) assert.ok(names.includes(name), name);
});
