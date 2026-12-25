// Чужая высадка у своего берега: карта, письмо «Перед концом хода» и карточка (Щ42, Щ53).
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
import { idleSpots } from '../src/idleSpots.ts';
import { drawLandings } from '../src/landingMarks.ts';
import { landings } from '../src/landings.ts';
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

test('якорь брошен в один ход, атака — не раньше следующего; между ними высадку видно на карте, в письме и в карточке', () => {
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
  assert.match(drawLandings([landing!], 40, (x) => x * 40), /app-landing hit.*flags\/spain/);

  const first = idleSpots(hasty)[0]!;
  assert.equal(first.id, 'landing');
  assert.equal(first.title, `Десант: ${landing!.name}`);
  assert.equal(first.note, `Испания · кораблей: ${fleet.length}, огонь ${landing!.fire} · полков: до ${landing!.room}`);
  assert.ok(cellInfo(hasty.game, seenOf(hasty), hasty.me, landing!.at.x, landing!.at.y).notes.some((n) => n.startsWith('десант: ')));

  const struck = resolve(hasty, attack);
  assert.ok(struck.events.some((e) => e.type === 'army/battle' && (e.data as Battle).province === shore));
});
