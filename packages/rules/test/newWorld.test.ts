// Карта баланса части 9д: раздел 11 свода «Новый Свет».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellAt, portZone } from '../src/board/index.ts';
import { stepsBetween } from '../src/modules/navy/api.ts';
import { newWorld as overseas, provincesToWin } from '../src/modules/politics/api.ts';
import { civ, pol } from './helpers.ts';
import { TRIBES, newWorld } from './newWorld.ts';
import { SIX } from './six.ts';
import { LANDS } from './twelve.ts';

const game = newWorld();
const { board } = game;
const cellsOf = (owner: string) => board.cells.filter((c) => pol(game).owners[c.province] === owner);

test('9д, карта: 24 области Старого Света и 10 Нового, для победы нужно 13 — держава и четыре страны', () => {
  assert.deepEqual([board.provinces.size, overseas(game.state.settings).size, provincesToWin(board, game.state.settings)], [34, 10, 13]);
  const held = (owner: string): number => Object.values(pol(game).owners).filter((o) => o === owner).length;
  assert.deepEqual([SIX.map(held), LANDS.map(held), TRIBES.map(held)], [Array(6).fill(1), Array(6).fill(3), Array(5).fill(2)]);
  assert.equal(1 + 4 * 3, 13);
});

test('9д, карта: у всех племён одинаковая земля и одинаковые соседи клеток, у каждого все шесть новых клеток, холмы и горы', () => {
  const shape = (tribe: string): string[] => {
    const own = cellsOf(tribe);
    const first = own[0]!;
    return own.map((c) => `${c.x - first.x},${c.y - first.y} ${c.code}: ${c.neighbors.map((n) => `${board.cells[n]!.x - first.x},${board.cells[n]!.y - first.y}`).join(' ')}`);
  };
  for (const tribe of TRIBES) assert.deepEqual(shape(tribe), shape('aztec'), tribe);
  assert.deepEqual([...'utcnidbM'].filter((code) => !cellsOf('aztec').some((c) => c.code === code)), []);
});

test('9д, карта: города племён — порты, и от каждой державы туда доходят морем', () => {
  for (const province of overseas(game.state.settings)) {
    const town = board.provinces.get(province)!.town!;
    assert.ok(civ(game).ports.includes(town), `область ${province}`);
    for (const power of SIX) assert.notEqual(stepsBetween(board, pol(game), power, 'home', portZone(board, town)!), null);
  }
});

test('9д, карта: места раздаются: держава i сидит там, где велено', () => {
  const turned = newWorld(1, [...SIX].reverse());
  assert.deepEqual(SIX.map((p) => pol(turned).capitals[p]), SIX.map((p) => pol(game).capitals[p]).reverse());
  assert.equal(cellAt(turned.board, 4, 14)!.province, 1);
});
