import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as content from '@imp/rules/content';
import { powerName, townName, word, WORDS, type WordGroup } from '../src/words.ts';
import { findWorld } from './world.ts';

/** Все списки имён из `content`: группа словаря → имена. */
const CONTENT: Readonly<Partial<Record<WordGroup, readonly string[]>>> = {
  good: content.GOODS,
  recipe: content.RECIPE_IDS,
  regiment: Object.keys(content.REGIMENTS),
  arm: content.LINE,
  ship: content.SHIP_KINDS,
  shipClass: [...new Set(Object.values(content.SHIPS).map((ship) => ship.class))],
  tech: content.TECH_IDS,
  unit: content.UNIT_KINDS,
  worker: content.WORKER_LEVELS,
  mission: content.MISSIONS,
  task: content.MISSION_KINDS,
  courage: content.COURAGES,
  gun: Object.keys(content.GUNS),
  link: Object.keys(content.CARRY),
  terrain: Object.keys(content.TERRAIN),
};

const russian = (name: string): boolean => /^[А-Яа-яЁё]/.test(name);

test('Часть 3: у каждого имени из content есть русское', () => {
  for (const [group, ids] of Object.entries(CONTENT) as [WordGroup, readonly string[]][]) {
    for (const id of ids) assert.ok(russian(word(group, id)), `${group}: нет русского имени для «${id}»`);
    assert.deepEqual(Object.keys(WORDS[group]).sort(), [...ids].sort(), `${group}: в словаре лишние имена`);
  }
});

test('Часть 3: у каждой страны и города из worlds есть русское имя', () => {
  const countries = new Set<string>();
  const towns = new Set<string>();
  for (let n = 1; n <= 12; n++) {
    const { grid, options } = findWorld(n).made;
    const politics = options.modules!.politics as { powers: object; minors: object };
    for (const id of [...Object.keys(politics.powers), ...Object.keys(politics.minors)]) countries.add(id);
    for (const { name } of grid.towns!) towns.add(name!);
  }
  for (const id of countries) assert.ok(russian(word('country', id)), `нет русского имени страны «${id}»`);
  for (const name of towns) assert.ok(russian(word('town', name)), `нет русского имени города «${name}»`);
  assert.deepEqual(Object.keys(WORDS.country).sort(), [...countries].sort(), 'в словаре лишние страны');
});

test('Часть 3: имена держав переехали в словарь, незнакомое имя не роняет экран', () => {
  assert.equal(powerName('england'), 'Англия');
  assert.equal(word('good', 'нет такого'), 'нет такого');
  assert.deepEqual(['London', 'Lisbon 4', 'aztec', 'aztec 2', 'Nowhere'].map(townName), ['Лондон', 'Лиссабон 4', 'Ацтеки', 'Ацтеки 2', 'Nowhere']);
});
