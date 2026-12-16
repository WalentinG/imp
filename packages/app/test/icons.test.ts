import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor } from '@imp/rules';
import { GOODS, LINE, MISSIONS, SHIPS, UNIT_KINDS, WORKER_LEVELS } from '@imp/rules/content';
import { generateWorld, renderWorld, setBoard } from '@imp/sketch';
import { newWorld } from '../../rules/test/newWorld.ts';
import { ICONS } from '../src/icons.ts';
import { iconMap, unitArt } from '../src/mapIcons.ts';
import { russianMap } from '../src/mapWords.ts';

test('Иконки: на листе 7 × 10 есть каждый товар, отряд, рабочий, род войск, представительство и класс корабля', () => {
  assert.equal(new Set(ICONS).size, 66);
  const names: readonly string[] = ICONS;
  for (const name of [...GOODS, ...UNIT_KINDS, ...WORKER_LEVELS, ...MISSIONS, ...LINE.map((arm) => `arm:${arm}`), ...Object.values(SHIPS).map((s) => `ship:${s.class}`)]) assert.ok(names.includes(name), name);
});

test('Иконки: схема отдаёт местность, порты, месторождения и отряды в том виде, который умеет заменить mapIcons', () => {
  const game = newWorld();
  const world = generateWorld(game.grid);
  const view = viewFor(game, 'portugal');
  setBoard(world, { ...view, deposits: { '40,14': 'gold' }, ports: [{ x: 40, y: 13 }] });
  const before = russianMap(renderWorld(world, { cell: 40, unitArt }));
  const after = iconMap(before);
  const images = (after.match(/<image /g) ?? []).length;
  assert.equal((before.match(/<image /g) ?? []).length, view.units.length);
  // Пятнадцать видов клеток, месторождение, порт и все видимые отряды.
  assert.equal(images, 15 + 2 + view.units.length);
  assert.equal((after.match(/data-cell=/g) ?? []).length, (before.match(/data-cell=/g) ?? []).length);
});
