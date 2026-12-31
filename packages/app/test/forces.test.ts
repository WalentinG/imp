import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '@imp/rules';
import { borders, cellAt, seaZones } from '@imp/rules/board';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { capitalOf, rulerOf } from '@imp/rules/modules/politics';
import type { Shelf } from '@imp/rules/modules/stock';
import { check, seenOf } from '../src/draft.ts';
import { disbandForce, without } from '../src/forceDisband.ts';
import { attack, attackReach, dropForce, forceOrderOf, forcesAt, landingReach, march, marchReach, mission, putForce, sail, sailReach } from '../src/forceOrders.ts';
import { forceStops, waitingAt } from '../src/forceQueue.ts';
import { orderText } from '../src/orderWords.ts';
import { begin, endTurn, loadParty, politics, saveParty, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

/** Голландия в мире 1: Шотландия (alba) рядом по суше (области 28, 29) и за морем (27). Полки выданы вместо стартовых: мушкетёры с конной артиллерией берут и область с фортом — без пушек стену не взять (Ч9). */
const ME = 'holland';
const LAND = 28;
const OVERSEA = 27;
function start(where: 'home' | 'front' = 'home'): Party {
  const party = begin(findWorld(1), ME);
  const { state } = party.game;
  const { army, stock } = state.modules as unknown as { army: ArmyState; stock: Record<string, Shelf> };
  const { board } = party.game;
  const capital = board.cells[capitalOf(politics(party.game), ME)]!.province;
  const home = where === 'home' ? capital : front(party);
  const mine: Regiment[] = Array.from({ length: 6 }, (_, i) => ({ id: `${ME}-musketeers-${i + 1}`, owner: ME, kind: i % 3 < 2 ? 'musketeers' : 'horseArtillery', province: home, losses: 0, points: 0 }));
  const modules = { ...state.modules, army: { regiments: [...army.regiments.filter((r) => r.owner !== ME), ...mine] }, stock: { ...stock, [ME]: { ...stock[ME]!, grain: 99, meat: 99, fish: 99 } } };
  return { ...party, game: { ...party.game, state: { ...state, modules } } };
}
/** Своя область на границе с областью LAND: из столицы до неё по суше не достать. */
const front = (party: Party): number => [...party.game.board.provinces.keys()].find((p) => rulerOf(politics(party.game), p) === ME && borders(party.game.board, p, LAND))!;
const give = (party: Party, ...orders: Order[]): Party => ({ ...party, draft: orders.reduce(putForce, party.draft) });
const regiments = (party: Party) => (seenOf(party).state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === ME);
const ships = (party: Party) => (seenOf(party).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === ME);
const ids = (list: readonly { id: string }[]): string[] => list.map((item) => item.id);
const said = (party: Party, order: Order): string => {
  const verdict = check(seenOf(party), order);
  return verdict.ok ? '' : verdict.reason;
};
const owns = (party: Party, province: number): boolean => rulerOf(politics(party.game), province) === ME;
/** Клетка столицы: на ней карточка показывает корабли, что дома, и полки её области. */
const capital = (party: Party) => seenOf(party).board.cells[capitalOf(politics(party.game), ME)]!;

test('Часть 9: у полка и у корабля один приказ — новый забирает имена из прежнего, отмена убирает приказ', () => {
  const party = start();
  const [a, b, c] = ids(regiments(party)) as [string, string, string];
  let draft = putForce([], attack(ME, [a, b, c], LAND));
  draft = putForce(draft, march(ME, [c], 11));
  assert.deepEqual(draft.map((o) => [o.order, o.regiments]), [['attack', [a, b]], ['march', [c]]]);
  draft = putForce(draft, attack(ME, [a, b], 29));
  assert.deepEqual(draft.map((o) => [o.order, o.to]), [['march', 11], ['attack', 29]]);
  assert.equal(forceOrderOf(draft, 'regiments', a)?.to, 29);
  assert.deepEqual(dropForce(draft, forceOrderOf(draft, 'regiments', a)!).map((o) => o.order), ['march']);

  const fleet = ids(ships(party));
  const sea = putForce(putForce(draft, sail(ME, fleet, { x: 0, y: 0 })), mission(ME, [fleet[0]!], 'patrol'));
  assert.deepEqual(sea.filter((o) => o.ships).map((o) => [o.order, o.ships]), [['sail', [fleet[1]]], ['mission', [fleet[0]]]]);
  assert.equal(sea.filter((o) => o.regiments).length, 2, 'приказы полкам корабли не трогают');
  assert.deepEqual(loadParty(saveParty({ ...party, draft: sea })).draft, sea);
});

test('Часть 9: карточка клетки — полки области, корабли дома и в зоне моря; отказ называет причину', () => {
  const party = start();
  const seen = seenOf(party);
  const here = forcesAt(seen, ME, capital(party));
  assert.equal(here.regiments.length, 6);
  assert.equal(here.ships.length, 2);
  assert.deepEqual(forcesAt(seen, 'england', capital(party)), { regiments: [], ships: [] });

  // Войны с Шотландией нет: атака и высадка закрыты, причина — из проверки движка.
  const near = regiments(start('front'));
  assert.equal(said(start('front'), attack(ME, ids(near), LAND)), 'войны с alba нет');
  assert.deepEqual(attackReach(seenOf(start('front')), ME, near), { open: [], verdict: { ok: false, reason: 'войны с alba нет' } });
  assert.equal(said(party, attack(ME, ids(here.regiments), LAND)), 'область не граничит');
  assert.equal(said(party, attack(ME, ids(here.regiments), OVERSEA)), 'область не граничит');
  assert.equal(said(party, march(ME, ids(here.regiments), capital(party).province)), 'полк уже там');
  assert.equal(marchReach(seen, ME, here.regiments).open.length, 3, 'идти можно в три другие свои области');
  // Корабль дома задания не берёт: высадка начинается с выхода в море.
  assert.equal(said(party, mission(ME, ids(here.ships), 'patrol')), 'корабль дома');
  assert.equal(landingReach(seen, ME, here.ships).verdict.ok, false);
  const reach = sailReach(seen, ME, here.ships);
  assert.ok(reach.open.length > 0 && reach.open.length < seaZones(seen.board).cells.length, 'за ход доплыть можно не всюду');
  assert.equal(said(party, sail(ME, ids(here.ships), 'home')), 'корабли уже там');
  assert.equal(orderText(seen, mission(ME, ids(here.ships), 'landing', OVERSEA)), 'задание «высадка» у области Перт');
  assert.equal(orderText(seen, sail(ME, ids(here.ships), 'home')), 'плыть домой');
});

test('Часть 9: область взята по суше и через море; высадка идёт три хода', () => {
  let party = start();
  const army = ids(regiments(party));
  const fleet = ids(ships(party));
  const home = capital(party).province;

  // Ход 1: война, три полка идут к границе, корабли выходят в море — в зону у берега области за морем.
  const first: Order[] = [{ power: ME, order: 'war', to: 'alba' }, march(ME, army.slice(0, 3), front(party))];
  const zone = sailReach(seenOf(party), ME, ships(party)).open.find(({ x, y }) => {
    const after = endTurn(give(party, ...first, sail(ME, fleet, { x, y })));
    return check(seenOf(after), mission(ME, fleet, 'landing', OVERSEA)).ok;
  })!;
  party = endTurn(give(party, ...first, sail(ME, fleet, zone)));
  assert.deepEqual(regiments(party).map((r) => r.province), [front(party), front(party), front(party), home, home, home]);
  const at = ships(party)[0]!.at!;
  assert.equal(forcesAt(seenOf(party), ME, cellAt(seenOf(party).board, zone.x, zone.y)!).ships.length, 2, 'корабли видны на клетке своей зоны');
  assert.equal(forcesAt(seenOf(party), ME, capital(party)).ships.length, 0);

  // Ход 2: по суше — атака соседней области; корабли встают на высадку. Через море полкам ещё нельзя.
  assert.ok(attackReach(seenOf(party), ME, regiments(party).slice(0, 3)).open.some(({ x, y }) => cellAt(seenOf(party).board, x, y)!.province === LAND));
  assert.equal(said(party, attack(ME, army.slice(3), OVERSEA)), 'область не граничит');
  assert.ok(landingReach(seenOf(party), ME, ships(party)).open.some(({ x, y }) => cellAt(seenOf(party).board, x, y)!.province === OVERSEA));
  party = endTurn(give(party, attack(ME, army.slice(0, 3), LAND), mission(ME, fleet, 'landing', OVERSEA)));
  assert.equal(owns(party, LAND), true, 'область взята по суше');
  assert.deepEqual(ships(party).map((s) => [s.at, s.mission?.kind, s.mission?.to]), [[at, 'landing', OVERSEA], [at, 'landing', OVERSEA]]);

  // Ход 3: полки из области с портом атакуют через море.
  const aboard = regiments(party).filter((r) => r.province === home);
  assert.equal(said(party, attack(ME, ids(aboard), OVERSEA)), '');
  assert.equal(owns(party, OVERSEA), false);
  party = endTurn(give(party, attack(ME, ids(aboard), OVERSEA)));
  assert.equal(owns(party, OVERSEA), true, 'область взята через море');
  assert.ok(regiments(party).some((r) => r.province === OVERSEA));
});

test('Часть 11: «Следующий ›» видит полки и корабли без приказа, но не дозор, высадку и разбитых', () => {
  const party = start();
  const { x, y } = capital(party);
  const names = ids(regiments(party));
  const none = new Set<string>();
  const stops = forceStops(party.game, ME);
  assert.deepEqual(stops.map((s) => [s.key, s.at]), [['regiments', { x, y }], ['ships', { x, y }]]);
  assert.deepEqual(waitingAt(stops[0]!, [], none), names);
  assert.deepEqual(waitingAt(stops[0]!, putForce([], attack(ME, names.slice(1), LAND)), none), names.slice(0, 1));
  assert.deepEqual(waitingAt(stops[0]!, [], new Set(names)), []);

  const { modules } = party.game.state;
  const { ships: fleet } = modules[NAVY] as NavyState;
  const change = (patch: Record<string, unknown>): Party['game'] => ({ ...party.game, state: { ...party.game.state, modules: { ...modules, ...patch } } });
  const zone = seaZones(party.game.board).zoneOf.values().next().value!;
  const keysWith = (kind: string): string[] => forceStops(change({ [NAVY]: { ...(modules[NAVY] as NavyState), ships: fleet.map((s) => (s.owner === ME ? { ...s, at: zone, mission: { kind, courage: 'bold', ...(kind === 'landing' && { to: LAND }) } } : s)) } }), ME).map((s) => s.key);
  assert.deepEqual([keysWith('anchor'), keysWith('patrol'), keysWith('landing')], [['regiments', 'ships'], ['regiments'], ['regiments']]);
  const broken = change({ [ARMY]: { regiments: regiments(party).map((r) => ({ ...r, losses: 99 })) } });
  assert.deepEqual(forceStops(broken, ME).map((s) => s.key), ['ships']);
});

test('Часть 11: «Пусть стоит» лежит в записи, старая запись открывается без него, новый ход его снимает', () => {
  const fresh = start();
  const names = ids(regiments(fresh));
  const party = { ...fresh, resting: names.slice(0, 2) };
  const back = loadParty(saveParty(party));
  assert.deepEqual(back.resting, names.slice(0, 2));
  assert.deepEqual(waitingAt(forceStops(back.game, ME)[0]!, back.draft, new Set(back.resting)), names.slice(2), 'остальные ждут дальше');
  assert.deepEqual(loadParty(JSON.stringify({ ...JSON.parse(saveParty(party)), resting: undefined })).resting, []);

  const after = endTurn(back);
  assert.deepEqual(after.resting, []);
  assert.deepEqual(waitingAt(forceStops(after.game, ME)[0]!, after.draft, new Set(after.resting)), names);
});

test('Ш15, Щ52: роспуск собирает имена в один приказ, забирает их из прежних и снимается поштучно; движок его принимает', () => {
  const party = begin(findWorld(1), 'england');
  const seen = seenOf(party);
  const ships = (seen.state.modules.navy as { ships: { id: string; owner: string }[] }).ships.filter((s) => s.owner === 'england').map(({ id }) => id);
  const one = disbandForce([], 'england', 'ships', [ships[0]!]);
  const two = disbandForce(one, 'england', 'ships', [ships[1]!]);
  assert.deepEqual(two, [{ power: 'england', order: 'scrap', ships: [ships[0], ships[1]] }]);
  assert.deepEqual(without(two, 'ships', ships[0]!), [{ power: 'england', order: 'scrap', ships: [ships[1]] }]);
  assert.ok(two.every((order) => check(seen, order).ok));
  const left = (endTurn(party, two).game.state.modules.navy as { ships: { id: string; owner: string }[] }).ships.filter((s) => s.owner === 'england');
  assert.equal(left.length, ships.length - 2);
  const pikes = [{ power: 'england', order: 'march', regiments: ['a', 'b'], to: 1 }];
  assert.deepEqual(disbandForce(pikes, 'england', 'regiments', ['a']).map((o) => [o.order, o.regiments]), [['march', ['b']], ['demob', ['a']]]);
});
