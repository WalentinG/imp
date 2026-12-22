import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seaZones } from '@imp/rules/board';
import { DIPLOMACY } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import { portZone } from '@imp/rules/board';
import { courageOf, withCourage } from '../src/courage.ts';
import { check, seenOf } from '../src/draft.ts';
import { draftMarks } from '../src/draftMarks.ts';
import { blockade, braved, forceOrderOf, putForce, sail, sailReach } from '../src/forceOrders.ts';
import { orderText } from '../src/orderWords.ts';
import { begin, endTurn, politics, type Party } from '../src/party.ts';
import { troopAnswer } from '../src/tapActions.ts';
import { findWorld } from './world.ts';

const ME = 'england';
const start = begin(findWorld(1), ME);
const fleet = (party: Party): Ship[] => [...(party.game.state.modules[NAVY] as NavyState).ships].filter((s) => s.owner === ME) as Ship[];
const ids = (list: readonly Ship[]): string[] => list.map(({ id }) => id);
/** Весь флот вышел в море — смелым. */
const atSea = (): Party => {
  const [to] = sailReach(seenOf(start), ME, fleet(start)).open;
  return endTurn({ ...start, draft: [braved(sail(ME, ids(fleet(start)), to!), 'bold')] });
};

test('Щ24: смелость уходит с приказом плыть и держится в море', () => {
  assert.ok(fleet(atSea()).every((s) => s.mission?.kind === 'anchor' && s.mission.courage === 'bold'));
});

test('Щ24: сменить смелость — не приказ: корабли ждут, знака на карте нет, движок принимает; вернули прежнюю — черновик пуст', () => {
  const party = atSea();
  const seen = seenOf(party);
  const ships = fleet(party);
  const draft = withCourage(seen, [], ME, ships, 'careful');
  assert.equal(draft.length, 1);
  assert.ok(check(seen, draft[0]!).ok);
  assert.equal(forceOrderOf(draft, 'ships', ships[0]!.id), undefined);
  assert.deepEqual(draftMarks(seen, ME, draft), []);
  assert.equal(orderText(seen, draft[0]!), 'смелость флота: осторожно');
  assert.ok(ships.every((s) => courageOf(draft, s) === 'careful'));
  assert.deepEqual(withCourage(seen, draft, ME, ships, 'bold'), []);
  assert.ok(fleet(endTurn({ ...party, draft })).every((s) => s.mission?.courage === 'careful'));
  // Настоящий приказ забирает корабль из смены смелости.
  const home = sail(ME, [ships[0]!.id], 'home');
  const left = putForce(draft, home).find((o) => o.stance);
  assert.deepEqual(left?.ships ?? [], ids(ships).slice(1));
  assert.equal(withCourage(seen, [home], ME, [ships[0]!], 'bold')[0]!.courage, 'bold');
});

test('Щ20: порт врага у зоны флота — касание столицы даёт выбор: высадка или блокада; без войны блокады нет', () => {
  const { board } = start.game;
  const foe = 'spain';
  const port = board.cells[capitalOf(politics(start.game), foe)!]!;
  const zone = portZone(board, port.id)!;
  const navy = start.game.state.modules[NAVY] as NavyState;
  const ships = navy.ships.map((s) => (s.owner === ME ? { ...s, at: zone, mission: { kind: 'anchor' as const, courage: 'normal' as const } } : s));
  const calm = { ...start, game: { ...start.game, state: { ...start.game.state, modules: { ...start.game.state.modules, [NAVY]: { ...navy, ships } } } } } as Party;
  const order = blockade(ME, ids(fleet(calm)), port);
  assert.equal(check(seenOf(calm), order).ok, false);
  const dip = calm.game.state.modules[DIPLOMACY] as Record<string, unknown>;
  const war = { ...calm, game: { ...calm.game, state: { ...calm.game.state, modules: { ...calm.game.state.modules, [DIPLOMACY]: { ...dip, wars: [...(dip.wars as unknown[]), [ME, foe].sort()] } } } } } as Party;
  const verdict = check(seenOf(war), order);
  assert.deepEqual(verdict, { ok: true });
  const acts = troopAnswer(seenOf(war), ME, { key: 'ships', list: fleet(war) }, [], port.x, port.y)!.acts.map(({ order: o }) => o.kind);
  assert.ok(acts.includes('blockade'), acts.join());
  assert.ok(seaZones(board).zoneOf.size > 0);
  assert.match(orderText(seenOf(war), order), /^задание «блокада»: порт /);
});
