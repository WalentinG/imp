import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn } from '@imp/rules';
import type { Booking } from '@imp/rules/modules/transport';
import { seenOf } from '../src/draft.ts';
import { arriving, haulOf, headline } from '../src/haul.ts';
import { begin, findWorld } from '../src/party.ts';

test('«Хозяйство», перевозка: прогноз по партии глазами игрока совпадает с бронью хода', () => {
  const found = findWorld(1);
  for (const me of found.made.options.powers) {
    const party = begin(found, me);
    const haul = haulOf(seenOf(party), me);
    const booked = resolveTurn(party.game, []).events.map((e) => e.data as Booking).find((b) => b?.power === me && 'ports' in b)!;
    const { byLand, byWater, lost } = booked.shipment;
    for (const f of haul.goods) assert.deepEqual([f.land, f.water, f.lost], [byLand[f.good] ?? 0, byWater[f.good] ?? 0, lost[f.good] ?? 0], `${me} ${f.good}`);
    assert.equal(haul.used, booked.holds);
    assert.equal(arriving(haul, 'grain'), (byLand.grain ?? 0) + (byWater.grain ?? 0));
    assert.ok(headline(haul, 9).every((f) => !['grain', 'meat', 'fish'].includes(f.good)));
  }
});
