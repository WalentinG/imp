import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVILIANS } from '@imp/rules/modules/civilians';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { borders } from '@imp/rules/board';
import { capitalOf, rulerOf } from '@imp/rules/modules/politics';
import { march, putForce } from '../src/forceOrders.ts';
import { forceStops, waitingAt } from '../src/forceQueue.ts';
import { homeForces, newcomers, nextAsleep } from '../src/forceSleep.ts';
import { begin, endTurn, loadParty, politics, saveParty, type Party } from '../src/party.ts';
import { civilians } from '../src/cellInfo.ts';
import { sleeping, waiting } from '../src/unitOrders.ts';
import { findWorld } from './world.ts';

/** Голландия в мире 1, вместо стартовых полков — три полка в столице, три на границе со Шотландией (область 28). */
const ME = 'holland';
function start(): Party {
  const party = begin(findWorld(1), ME);
  const { board, state } = party.game;
  const capital = board.cells[capitalOf(politics(party.game), ME)]!.province;
  const front = [...board.provinces.keys()].find((p) => rulerOf(politics(party.game), p) === ME && borders(board, p, 28))!;
  const army = state.modules[ARMY] as ArmyState;
  const mine: Regiment[] = Array.from({ length: 6 }, (_, i) => ({ id: `${ME}-musketeers-${i + 1}`, owner: ME, kind: 'musketeers', province: i < 3 ? capital : front, losses: 0, points: 0 }));
  return { ...party, game: { ...party.game, state: { ...state, modules: { ...state.modules, [ARMY]: { regiments: [...army.regiments.filter((r) => r.owner !== ME), ...mine] } } } } };
}
const home = ['holland-musketeers-1', 'holland-musketeers-2', 'holland-musketeers-3'];
const away = ['holland-musketeers-4', 'holland-musketeers-5', 'holland-musketeers-6'];
const ships = (party: Party): string[] => (party.game.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === ME).map(({ id }) => id);

test('Сон войск: полки в столице и корабли в её порту спят сами, на границе — нет', () => {
  const party = start();
  assert.ok(ships(party).length > 0, 'в мире 1 у Голландии есть корабли');
  assert.deepEqual(homeForces(party.game, ME).sort(), [...home, ...ships(party)].sort());
});

test('Сон войск: в первый ход спят только полки, корабли ждут приказа; со второго корабли в порту спят', () => {
  const first = begin(findWorld(1), ME);
  const fleet = ships(first);
  assert.ok(fleet.length > 0);
  assert.deepEqual([...first.asleep].sort(), homeForces(first.game, ME).filter((id) => !fleet.includes(id)).sort());
  const waits = forceStops(first.game, ME).flatMap((s) => waitingAt(s, first.draft, new Set(first.asleep)));
  assert.ok(fleet.every((id) => waits.includes(id)));
  const second = endTurn(first, []);
  assert.ok(ships(second).every((id) => second.asleep.includes(id)));
});

test('Просьба автора: новый полк или корабль в свой первый ход не спит и ждёт приказа; простоял ход дома — уснул', () => {
  const now = start();
  const [ship, regiment] = [ships(now)[0]!, home[0]!];
  const { modules } = now.game.state;
  const [army, navy] = [modules[ARMY] as ArmyState, modules[NAVY] as NavyState];
  const was = { ...now.game, state: { ...now.game.state, modules: { ...modules, [ARMY]: { ...army, regiments: army.regiments.filter((r) => r.id !== regiment) }, [NAVY]: { ...navy, ships: navy.ships.filter((s) => s.id !== ship) } } } };
  assert.deepEqual([...newcomers(was, now.game, ME)].sort(), [regiment, ship].sort());
  const asleep = nextAsleep(was, now.game, ME, [], []);
  assert.deepEqual([...asleep].sort(), homeForces(now.game, ME).filter((id) => id !== ship && id !== regiment).sort());
  const waits = forceStops(now.game, ME).flatMap((s) => waitingAt(s, [], new Set(asleep)));
  assert.ok(waits.includes(ship) && waits.includes(regiment));
  const later = nextAsleep(now.game, now.game, ME, asleep, []);
  assert.ok(later.includes(ship) && later.includes(regiment));
});

test('Сон войск: спящих очередь не предлагает, и сон держится из хода в ход, пока не дан приказ', () => {
  const fresh = start();
  const party = { ...fresh, asleep: [...homeForces(fresh.game, ME), away[0]!] };
  const stops = forceStops(party.game, ME);
  const waiting = stops.flatMap((s) => waitingAt(s, party.draft, new Set(party.asleep)));
  assert.deepEqual(waiting.sort(), away.slice(1).sort(), 'ждут только неспящие на границе');

  // Спящему на границе дали приказ — проснулся; второй остался спать.
  const { board } = party.game;
  const [capital, front] = [board.cells[capitalOf(politics(party.game), ME)]!.province, (party.game.state.modules[ARMY] as ArmyState).regiments.find((r) => r.id === away[1])!.province];
  const to = [...board.provinces.keys()].find((p) => p !== capital && rulerOf(politics(party.game), p) === ME && borders(board, p, front))!;
  const after = endTurn({ ...party, asleep: [...party.asleep, away[1]!], draft: putForce([], march(ME, [away[1]!], to)) });
  assert.ok(after.asleep.includes(away[0]!), 'без приказа спит дальше');
  assert.ok(!after.asleep.includes(away[1]!), 'с приказом проснулся');
  for (const id of [...home, ...ships(after)]) assert.ok(after.asleep.includes(id), `${id} дома спит`);
  assert.ok(!after.asleep.includes(away[2]!), 'неспящий не уснул');
});

test('Сон войск: спящие лежат в записи; в старой записи без них спят те, кто дома', () => {
  const party = { ...start(), asleep: [away[0]!] };
  assert.deepEqual(loadParty(saveParty(party)).asleep, [away[0]]);
  const old = loadParty(JSON.stringify({ ...JSON.parse(saveParty(party)), asleep: undefined }));
  assert.deepEqual([...old.asleep].sort(), homeForces(party.game, ME).sort());
});

test('Сон отрядов: все пять видов засыпают по приказу и спят из хода в ход, пока не разбудят', () => {
  const fresh = begin(findWorld(1), ME);
  const land = civilians(fresh.game);
  const kinds = ['builder', 'engineer', 'explorer', 'railBuilder', 'merchant'] as const;
  const cell = land.units.find((u) => u.power === ME)!.cell;
  const units = [...land.units.filter((u) => u.power !== ME), ...kinds.map((kind) => ({ id: `${ME}-${kind}-9`, power: ME, kind, cell, asleep: false }))];
  let party: Party = { ...fresh, game: { ...fresh.game, state: { ...fresh.game.state, modules: { ...fresh.game.state.modules, [CIVILIANS]: { ...land, units } } } } };
  party = endTurn(party, kinds.map((kind) => ({ power: ME, order: 'sleep', unit: `${ME}-${kind}-9` })));
  for (let turn = 0; turn < 3; turn++) {
    assert.deepEqual(sleeping(party.game, [], ME).map((u) => u.kind).sort(), [...kinds].sort(), `ход ${turn + 1}`);
    assert.deepEqual(waiting(party.game, [], ME), []);
    party = endTurn(party, []);
  }
});
