import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor } from '@imp/rules';
import { GOODS, SHIPS, UNIT_KINDS } from '@imp/rules/content';
import { generateWorld, renderWorld, setBoard } from '@imp/sketch';
import { newWorld } from '../../rules/test/newWorld.ts';
import { ICONS } from '../src/icons.ts';
import { iconMap, unitArt } from '../src/mapIcons.ts';
import { russianMap } from '../src/mapWords.ts';

test('Иконки: на листе 7 × 6 есть каждый товар, отряд и класс корабля', () => {
  assert.equal(new Set(ICONS).size, 42);
  const names: readonly string[] = ICONS;
  for (const name of [...GOODS, ...UNIT_KINDS, ...Object.values(SHIPS).map((s) => `ship:${s.class}`)]) assert.ok(names.includes(name), name);
});

test('Иконки: схема отдаёт сырьё, месторождения и отряды в том виде, который умеет заменить mapIcons', () => {
  const game = newWorld();
  const world = generateWorld(game.grid);
  const view = viewFor(game, 'portugal');
  setBoard(world, { ...view, deposits: { '40,14': 'gold' } });
  const before = russianMap(renderWorld(world, { cell: 40, unitArt }));
  const after = iconMap(before);
  const images = (after.match(/<image /g) ?? []).length;
  assert.equal((before.match(/<image /g) ?? []).length, view.units.length);
  // Одиннадцать видов клеток с постоянным сырьём, одно месторождение, все видимые отряды.
  assert.equal(images, 11 + 1 + view.units.length);
  assert.equal((after.match(/data-cell=/g) ?? []).length, (before.match(/data-cell=/g) ?? []).length);
});
