// Чужая высадка у своего берега: карта и карточка (Щ42, Щ53).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coastTouches, seaZones } from '@imp/rules/board';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { ARMY, type ArmyState, type Battle } from '@imp/rules/modules/army';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { resolveTurn } from '@imp/rules';
import { cellInfo } from '../src/cellInfo.ts';
import { seenOf } from '../src/draft.ts';
import { drawLandings, drawMoored } from '../src/landingMarks.ts';
import { landings, ownLandings } from '../src/landings.ts';
import { mission } from '../src/forceOrders.ts';
import { mapData } from '../src/mapData.ts';
import { begin, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

const FOE = 'spain';
const calm = begin(findWorld(1), 'england');
const modules = calm.game.state.modules;
const { owners } = modules[POLITICS] as PoliticsState;
const { board } = calm.game;
const zones = seaZones(board).cells.map((_, i) => i + 1);
const shore = Object.keys(owners).map(Number).find((p) => owners[p] === calm.me && zones.some((z) => coastTouches(board, p, z)))!;
const zone = zones.find((z) => coastTouches(board, shore, z))!;
const withGame = (party: Party, more: object): Party => ({ ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, ...more } } } });
const war = withGame(calm, { [DIPLOMACY]: { ...(modules[DIPLOMACY] as DiplomacyState), wars: [[calm.me, FOE].sort()] } });
const fleet = (modules[NAVY] as NavyState).ships.filter((s) => s.owner === FOE);

/** Приказы Испании по ходам: плыть, встать на якорь, атаковать. */
const resolve = (party: Party, ...orders: Parameters<typeof resolveTurn>[1][number][]): Party => {
  const { game, events } = resolveTurn(party.game, orders);
  return { ...party, game, events };
};

test('якорь брошен в один ход, атака — не раньше следующего; между ними высадку видно на карте и в карточке', () => {
  const ids = fleet.map((s) => s.id);
  const regiments = (war.game.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === FOE).slice(0, 1).map((r) => r.id);
  const near = withGame(war, { [NAVY]: { ships: (modules[NAVY] as NavyState).ships.map((s) => (s.owner === FOE ? { ...s, at: zone, mission: { kind: 'anchor', courage: 'normal' } } : s)) } });
  assert.deepEqual(landings(near), []);
  const attack = { power: FOE, order: 'attack', regiments, to: shore } as const;
  // Якорь и атака в один ход: атаки нет.
  const hasty = resolve(near, { power: FOE, order: 'mission', ships: ids, kind: 'landing', to: shore }, attack);
  assert.ok(!hasty.events.some((e) => e.type === 'army/battle' && (e.data as Battle).province === shore));

  const [landing, ...rest] = landings(hasty);
  assert.equal(rest.length, 0);
  assert.deepEqual([landing!.foe, landing!.province, landing!.mine, landing!.ships], [FOE, shore, true, fleet.length]);
  assert.ok(landing!.fire > 0 && landing!.room > 0);
  assert.ok(mapData(hasty.game, hasty.me).board.fleets.some((f) => f.owner === FOE && f.x === landing!.at.x && f.y === landing!.at.y && f.kind));
  assert.match(drawLandings([landing!], 40, (x) => x * 40, () => null), /app-landing hit.*flags\/spain/);

  assert.ok(cellInfo(hasty.game, seenOf(hasty), hasty.me, landing!.at.x, landing!.at.y).notes.some((n) => n.startsWith('десант: ')));

  const struck = resolve(hasty, attack);
  assert.ok(struck.events.some((e) => e.type === 'army/battle' && (e.data as Battle).province === shore));
});

test('Щ53: свой корабль на высадке сразу после приказа стоит у берега цели с якорем, и на следующий ход тоже; без задания — где стоял', () => {
  const mine = (modules[NAVY] as NavyState).ships.filter((s) => s.owner === calm.me).map((s) => s.id);
  const to = Object.keys(owners).map(Number).find((p) => owners[p] !== calm.me && zones.some((z) => coastTouches(board, p, z)))!;
  const at = zones.find((z) => coastTouches(board, to, z))!;
  const foe = owners[to]!;
  const sea = withGame(calm, { [DIPLOMACY]: { ...(modules[DIPLOMACY] as DiplomacyState), wars: [[calm.me, foe].sort()] }, [NAVY]: { ships: (modules[NAVY] as NavyState).ships.map((s) => (mine.includes(s.id) ? { ...s, at, mission: { kind: 'anchor', courage: 'normal' } } : s)) } });
  assert.deepEqual(ownLandings(sea), []);
  const order = mission(calm.me, mine, 'landing', to);
  const [spot, ...rest] = ownLandings({ ...sea, draft: [order] });
  assert.equal(rest.length, 0);
  assert.ok(board.cells.find((c) => c.x === spot!.x && c.y === spot!.y)!.neighbors.some((n) => board.cells[n]!.province === to));
  // Канат идёт от носа; издали корабля нет — один якорь.
  const drawn = (bow?: { x: number; y: number }) => drawMoored([spot!], 40, (x) => x * 40, () => ({ x: 1, y: 1, rx: 1, ry: 1, flat: true, ...(bow && { bow, drop: { x: 2, y: 4 } }) }));
  assert.match(drawn({ x: 2, y: 3 }), /app-landing own.*d="M80 120Q.*thing-anchor/);
  assert.match(drawn(), /^<g class="app-landing own"><g transform.*thing-anchor/);
  const next = resolve(sea, order);
  assert.deepEqual(ownLandings(next), [spot]);
  assert.ok(mapData(next.game, next.me).board.fleets.some((f) => f.owner === next.me && f.x === spot!.x && f.y === spot!.y));
});
