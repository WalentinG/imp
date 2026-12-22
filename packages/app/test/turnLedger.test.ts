import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { seenBy, type GameEvent } from '@imp/rules';
import { GOODS } from '@imp/rules/content';
import { seenOf } from '../src/draft.ts';
import { shelfOf } from '../src/economyNeeds.ts';
import { begin, endTurn } from '../src/party.ts';
import { report } from '../src/turnReport.ts';
import { INCOME, WAYS, ledgerOf } from '../src/turnLedger.ts';
import { findWorld } from './world.ts';

const GOODS_ONLY = GOODS.filter((g) => g !== 'money');

test('Склад за ход сходится со складом движка: было, приход, расход, стало — по каждому товару', () => {
  for (const me of ['england', 'portugal']) {
    let p = begin(findWorld(1), me);
    const met = new Set<string>();
    for (let i = 0; i < 25; i++) {
      const was = shelfOf(seenOf(p), me);
      p = endTurn(p, bot(seenBy(p.game, me), me, byCountry(p.game.state.settings.powers)[me]));
      const now = shelfOf(seenOf(p), me);
      const { ledger, food, lines } = report(p);
      const rows = new Map(ledger.rows.map((r) => [r.good, r]));
      for (const good of GOODS_ONLY) {
        const row = rows.get(good);
        assert.equal(row?.was ?? now[good], was[good], `${me}, ход ${i + 1}, ${good}: было`);
        assert.equal(row?.now ?? now[good], now[good]);
        for (const way of WAYS) if (row?.by[way]) (met.add(way), assert.ok(row.by[way]! > 0, `${good}: ${way}`));
        const deals = p.events.filter((e) => e.type === 'trade/deal').map((e) => e.data as { buyer: string; seller: string; good: string; count: number }).filter((d) => d.good === good);
        if (!p.events.some((e) => e.type === 'navy/caught')) assert.equal(row?.by.bought ?? 0, deals.filter((d) => d.buyer === me).reduce((n, d) => n + d.count, 0), `${good}: купили`);
        assert.equal(row?.by.eaten ?? 0, Object.values(food.meals).reduce((n, m) => n + (m[good] ?? 0), 0), `${good}: съели`);
      }
      // Мастерская — строкой «сырьё → изделие», и вместе они дают столбцы «в мастерские» и «сделали».
      const crafts = lines.filter((l) => l.from);
      for (const { good, by } of ledger.rows) {
        assert.equal(by.used ?? 0, crafts.reduce((n, l) => n + (l.from![good] ?? 0), 0));
        assert.equal(by.made ?? 0, crafts.reduce((n, l) => n + (l.goods![good] ?? 0), 0));
      }
    }
    for (const way of ['hauled', 'bought', 'made', 'used', 'built', 'eaten']) assert.ok(met.has(way), `${me}: ${way} за 25 ходов встретилось`);
  }
});

test('Склад за ход: перехваченное — «добыли», распродажа за долг — «продали», богатства и деньги не на складе', () => {
  const events: GameEvent[] = [
    { type: 'navy/caught', data: { hunter: 'england', power: 'spain', goods: { coal: 2, gold: 1 }, prize: { coal: 2, gold: 1 } } },
    { type: 'stock/received', data: { power: 'england', goods: { coal: 2, money: 200 } } },
    { type: 'stock/spent', data: { id: 'credit:england', power: 'england', cost: { wool: 3 } } },
    { type: 'stock/spent', data: { id: 'trade:spain', power: 'spain', cost: { wool: 9 } } },
  ];
  const { rows, ways, still } = ledgerOf(events, 'england', { coal: 5, wool: 1, iron: 4, tin: 0, money: 900 });
  assert.deepEqual(rows, [{ good: 'wool', was: 4, now: 1, by: { sold: 3 } }, { good: 'coal', was: 3, now: 5, by: { prize: 2 } }]);
  assert.deepEqual(ways, ['prize', 'sold']);
  assert.ok(INCOME.has('prize') && !INCOME.has('sold'));
  assert.deepEqual(still, [{ good: 'iron', n: 4 }]);
});
