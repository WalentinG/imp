import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '@imp/rules';
import { CIVILIANS, yieldOf, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, cellsOf, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { ways } from '@imp/rules/modules/transport';
import { seenOf } from '../src/draft.ts';
import { haulOf } from '../src/haul.ts';
import { landsOf } from '../src/lands.ts';
import { begin, type Party } from '../src/party.ts';
import { provinceCell } from '../src/places.ts';
import { powersOf } from '../src/powers.ts';
import { findWorld } from './world.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
const withLand = (party: Party, land: CiviliansState): Party => {
  const { game } = party;
  return { ...party, game: { ...game, state: { ...game.state, modules: { ...game.state.modules, [CIVILIANS]: land } } } as Game };
};

test('«Книга», Земли: каждая своя область один раз, столица первой, касание ведёт на её город', () => {
  const party = start();
  const seen = seenOf(party);
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  const lands = landsOf(seen, party.me);
  const provinces = new Set(cellsOf(seen.board, politics, party.me).map((c) => seen.board.cells[c]!.province));
  assert.deepEqual(new Set(lands.map((l) => l.province)), provinces);
  assert.equal(lands.length, provinces.size);
  assert.ok(lands[0]!.capital && lands[0]!.province === seen.board.cells[capitalOf(politics, party.me)]!.province);
  for (const l of lands) assert.deepEqual(l.cell, provinceCell(seen, party.me, l.province));
  assert.ok(lands.every((l) => l.level <= l.most));
});

test('«Книга», Земли: выработка клетки без пути к столице видна у её области как «не вывезти» и пропадает в прогнозе', () => {
  const party = start();
  const seen = seenOf(party);
  const land = seen.state.modules[CIVILIANS] as CiviliansState;
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  const roads = ways(seen.board, politics, land, seen.state.modules[TECHNOLOGY] as TechnologyState, party.me);
  const far = cellsOf(seen.board, politics, party.me).find((c) => {
    const t = seen.board.cells[c]!.terrain;
    const link = roads.get(c);
    return t && !t.water && t.resource && !t.needsSurvey && !(link && (link.land || link.water));
  })!;
  assert.ok(far !== undefined, 'нужна своя клетка без пути');
  const grown = withLand(party, { ...land, levels: { ...land.levels, [far]: 1 } });
  const after = seenOf(grown);
  const { good } = yieldOf(after.board, after.state.modules[CIVILIANS] as CiviliansState, far)!;
  const province = after.board.cells[far]!.province;
  const stuck = (p: Party) => landsOf(seenOf(p), p.me).find((l) => l.province === province)!.goods.find((g) => g.good === good)?.stuck ?? 0;
  const lost = (p: Party) => haulOf(seenOf(p), p.me).goods.find((f) => f.good === good)?.lost ?? 0;
  assert.equal(stuck(grown) - stuck(party), 1);
  assert.equal(lost(grown) - lost(party), 1);
  // П5: причина — нет пути, а не уровень перевозки.
  const roadless = (p: Party) => landsOf(seenOf(p), p.me).find((l) => l.province === province)!.goods.find((g) => g.good === good)?.roadless ?? 0;
  assert.equal(roadless(grown) - roadless(party), 1);
});

test('«Книга», Державы: шесть держав, своя отмечена, полки и корабли — сколько видно', () => {
  const party = start();
  const seen = seenOf(party);
  const { needed, powers } = powersOf(party, seen);
  assert.ok(needed > 0);
  assert.equal(powers.length, party.game.state.settings.powers.length);
  assert.deepEqual(powers.filter((p) => p.me).map((p) => p.id), [party.me]);
  assert.ok(powers.every((p, i) => i === 0 || powers[i - 1]!.held >= p.held));
  const ships = (seen.state.modules.navy as { ships: { owner: string }[] }).ships;
  for (const p of powers) assert.equal(p.ships, ships.filter((s) => s.owner === p.id).length);
});
