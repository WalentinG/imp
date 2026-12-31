import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, type Game, type Order } from '@imp/rules';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, cellsOf, type PoliticsState } from '@imp/rules/modules/politics';
import type { Booking } from '@imp/rules/modules/transport';
import { check, seenOf } from '../src/draft.ts';
import { checkHold, evenHolds } from '../src/holdLimits.ts';
import { holdSplitOf, holdsCaption, withHold } from '../src/holdSplit.ts';
import { begin, type Party } from '../src/party.ts';
import { freeHolds } from '../src/tradeOrders.ts';
import { findWorld } from './world.ts';

const withModule = (party: Party, id: string, state: unknown): Party =>
  ({ ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [id]: state } } } as Game });

/** Держава с портами на всех своих клетках у моря и выработкой на всей земле: грузу в портах мало трюмов. */
function busy(): Party {
  const found = findWorld(1);
  const party = begin(found, found.made.options.powers[0]!);
  const { board, state } = party.game;
  const politics = state.modules[POLITICS] as PoliticsState;
  const land = state.modules[CIVILIANS] as CiviliansState;
  const own = cellsOf(board, politics, party.me);
  const capital = capitalOf(politics, party.me);
  const coast = own.filter((c) => c !== capital && board.cells[c]!.terrain && !board.cells[c]!.terrain!.water && board.cells[c]!.neighbors.some((n) => board.cells[n]!.terrain?.water));
  const levels = Object.fromEntries(own.map((c) => [c, 2]));
  return withModule(party, CIVILIANS, { ...land, ports: [...land.ports, ...coast], levels: { ...land.levels, ...levels } });
}

const bookedOf = (party: Party, draft: readonly Order[]): Booking =>
  resolveTurn(party.game, [...draft]).events.map((e) => e.data as Booking).find((b) => b?.power === party.me && 'ports' in b)!;

test('П9, Ф1: без приказа движок отдаёт перевозке все трюмы, что может; рынку — остаток, как в брони хода', () => {
  const party = busy();
  const seen = seenOf(party);
  const split = holdSplitOf(seen, [], party.me);
  assert.ok(split.rows.length >= 2, 'в портах ждут разные товары');
  const waiting = split.rows.reduce((sum, r) => sum + r.waiting, 0);
  assert.ok(waiting > split.holds, 'груза больше, чем трюмов');
  assert.equal(split.own, false);
  assert.equal(split.used, split.holds);
  assert.equal(split.market, 0);
  assert.equal(split.used, bookedOf(party, []).holds);
  assert.equal(freeHolds(seen, [], party.me), 0);
  assert.equal(holdsCaption(split), `${split.holds} из ${split.holds} — заняты перевозкой`);
});

test('П9, Ф1: «−» у товара отдаёт трюм рынку приказом holds, его принимает движок; «Поровну» возвращает деление движку', () => {
  const party = busy();
  const seen = seenOf(party);
  const { me } = party;
  const row = holdSplitOf(seen, [], me).rows.find((r) => r.loaded > 0)!;
  assert.ok(checkHold(seen, [], me, row.good, row.loaded - 1).ok);
  const draft = withHold(seen, [], me, row.good, row.loaded - 1);
  assert.equal(draft.length, 1);
  assert.ok(check(seen, draft[0]!).ok);
  const after = holdSplitOf(seen, draft, me);
  assert.equal(after.own, true);
  assert.equal(after.market, 1);
  assert.equal(after.rows.find((r) => r.good === row.good)!.loaded, row.loaded - 1);
  assert.equal(after.used, bookedOf(party, draft).holds);
  assert.equal(freeHolds(seen, draft, me), 1);
  assert.deepEqual(evenHolds(seen, draft, me), []);
});

test('П9: «+» упирается — все трюмы дома уже везут или больше в портах не ждёт', () => {
  const party = busy();
  const seen = seenOf(party);
  const { me } = party;
  const row = holdSplitOf(seen, [], me).rows.find((r) => r.loaded > 0)!;
  const full = checkHold(seen, [], me, row.good, row.loaded + 1);
  assert.ok(!full.ok && /все трюмы дома уже везут/.test(full.reason));
  const freed = withHold(seen, [], me, row.good, 0);
  const all = holdSplitOf(seen, freed, me);
  assert.equal(all.rows.find((r) => r.good === row.good)!.loaded, 0);
  const over = checkHold(seen, freed, me, row.good, row.waiting + 1);
  assert.equal(over.ok, false);
});

test('Щ13, Щ14: корабль, которому велено выйти в море, трюмов не даёт; деление урезается, и окно это видит', () => {
  const party = busy();
  const seen = seenOf(party);
  const { me } = party;
  const navy = seen.state.modules[NAVY] as NavyState;
  const ship = navy.ships.find((s) => s.owner === me && s.at === undefined)!;
  const mine = withHold(seen, [], me, holdSplitOf(seen, [], me).rows[0]!.good, holdSplitOf(seen, [], me).rows[0]!.loaded);
  const sail: Order = { power: me, order: 'sail', ships: [ship.id], to: [0, 0] };
  const split = holdSplitOf(seen, [...mine, sail], me);
  assert.equal(split.leaving, 1);
  assert.equal(split.holds, holdsOf(navy, me, new Set([ship.id])));
  assert.ok(split.holds < holdSplitOf(seen, mine, me).holds);
  assert.equal(split.cut, true);
  assert.ok(split.used <= split.holds);
});

test('Щ12: корабли в море — трюмов дома нет, так и сказано', () => {
  const party = busy();
  const navy = party.game.state.modules[NAVY] as NavyState;
  const atSea = withModule(party, NAVY, { ...navy, ships: navy.ships.map((s) => (s.owner === party.me ? { ...s, at: 0 } : s)) });
  const split = holdSplitOf(seenOf(atSea), [], party.me);
  assert.equal(split.holds, 0);
  assert.equal(holdsCaption(split), 'корабли в море — трюмов дома нет');
  const r = split.rows[0];
  if (r) assert.match((checkHold(seenOf(atSea), [], party.me, r.good, 1) as { reason: string }).reason, /корабли в море/);
});

test('П10, Ф2: трюм под сделкой рынка груза не берёт — ни «+», ни «Авто», ни начало хода', async () => {
  const { filled } = await import('../src/holdFill.ts');
  const { holdUse } = await import('../src/haulRows.ts');
  const party = busy();
  const seen = seenOf(party);
  const { me } = party;
  const row = holdSplitOf(seen, [], me).rows.find((r) => r.loaded > 0)!;
  const bids: Order = { power: me, order: 'trade', bids: { timber: row.loaded }, offers: {} };
  const draft = [...withHold(seen, [], me, row.good, 0), bids];
  const no = checkHold(seen, draft, me, row.good, 1);
  assert.ok(!no.ok && /заняты торговлей/.test(no.reason));
  assert.ok(checkHold(seen, draft.slice(0, -1), me, row.good, 1).ok, 'без сделки трюм свободен');
  for (const next of [evenHolds(seen, draft, me), filled(seen, [bids], me)]) {
    const use = holdUse(seen, next, me);
    assert.deepEqual([use.trade, use.short, use.free], [row.loaded, 0, 0]);
    assert.ok(next.every((order) => check(seen, order).ok));
    assert.equal(holdSplitOf(seen, next, me).used, bookedOf(party, next).holds);
  }
  const gone: Order = { power: me, order: 'trade', bids: {}, offers: { steel: 5 } };
  assert.equal(holdUse(seen, [gone], me).trade, 0, 'чего нет на складе, трюма не держит');
});
