import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, type Game, type Order } from '@imp/rules';
import { GOODS } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, cellsOf, type PoliticsState } from '@imp/rules/modules/politics';
import type { Booking } from '@imp/rules/modules/transport';
import { seenOf } from '../src/draft.ts';
import { plannedFreight } from '../src/freight.ts';
import { HAUL_COLUMNS, haulRows, holdUse, moves } from '../src/haulRows.ts';
import { withHold } from '../src/holdSplit.ts';
import { begin, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};

/** Порты на всём своём берегу и земля второго уровня (руда без разведки игроку не видна, её не трогаем): груза больше, чем трюмов. */
function busy(): Party {
  const party = start();
  const { board, state } = party.game;
  const politics = state.modules[POLITICS] as PoliticsState;
  const land = state.modules[CIVILIANS] as CiviliansState;
  const own = cellsOf(board, politics, party.me);
  const coast = own.filter((c) => c !== capitalOf(politics, party.me) && !board.cells[c]!.terrain?.water && board.cells[c]!.neighbors.some((n) => board.cells[n]!.terrain?.water));
  const next = { ...land, ports: [...land.ports, ...coast], levels: { ...land.levels, ...Object.fromEntries(own.filter((c) => !board.cells[c]!.terrain?.needsSurvey).map((c) => [c, 2])) } };
  return { ...party, game: { ...party.game, state: { ...state, modules: { ...state.modules, [CIVILIANS]: next } } } as Game };
}

test('«Перевозка»: в двух колонках каждый товар, что возят, по разу; бумаги и денег нет', () => {
  const all = HAUL_COLUMNS.flat();
  assert.deepEqual(new Set(all), new Set(GOODS.filter((g) => g !== 'money' && g !== 'paper')));
  assert.equal(all.length, new Set(all).size);
  assert.ok(HAUL_COLUMNS.every((c) => c.length <= 14));
});

test('«Перевозка»: строки сходятся с бронью хода — по суше, морем, пропало; порты дают весь ждущий груз', () => {
  const party = busy();
  const { me } = party;
  const seen = seenOf(party);
  const first = [...haulRows(seen, [], me).values()].find((r) => r.loaded > 0)!;
  for (const draft of [[], withHold(seen, [], me, first.good, first.loaded - 1)] as const) {
    const { shipment } = resolveTurn(party.game, [...draft]).events.map((e) => e.data as Booking).find((b) => b?.power === me && 'ports' in b)!;
    for (const [good, row] of haulRows(seen, draft, me)) {
      assert.deepEqual([row.land, row.loaded, row.waiting - row.loaded + row.stuck], [shipment.byLand[good] ?? 0, shipment.byWater[good] ?? 0, shipment.lost[good] ?? 0], good);
      assert.equal(row.ports.reduce((sum, p) => sum + p.n, 0), row.waiting, good);
      if (moves(row)) assert.equal(row.opens, '');
    }
  }
});

test('«Перевозка»: трюмы дома = груз + рынок + свободно; лишние сделки рынка видны', () => {
  const party = start();
  const { me } = party;
  const seen = seenOf(party);
  const idle = holdUse(seen, [], me);
  assert.equal(idle.all, idle.haul + idle.trade + idle.free);
  const trade: Order = { power: me, order: 'trade', bids: { timber: idle.all + 2 }, offers: {} };
  const full = holdUse(seen, [trade], me);
  assert.deepEqual([full.free, full.short], [0, idle.haul + 2]);
});

test('«Перевозка»: у того, чего нет, сказано, что его откроет, — наука или Новый Свет', () => {
  const party = start();
  const rows = haulRows(seenOf(party), [], party.me);
  assert.equal(rows.get('gold')!.opens, 'Новый Свет');
  for (const good of ['sugar', 'lumber', 'steel'] as const) assert.ok(rows.get(good)!.opens.length > 3, good);
});

test('П9, Щ12: «не хватило трюмов» — ровно то, что осталось в портах, и когда все корабли в море', () => {
  const party = busy();
  const seen = seenOf(party);
  for (const holds of [0, 2]) {
    const left = plannedFreight(seen, party.me, { split: null, holds }).lost.find((l) => l.why === 'holds')!;
    const waiting = [...haulRows(seen, [], party.me).values()].reduce((sum, r) => sum + r.waiting, 0);
    assert.equal(Object.values(left.goods).reduce((sum, n) => sum + n, 0), waiting - holds);
  }
});
