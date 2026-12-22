import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import type { ShipKind } from '@imp/rules/content';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { foeOf, hitsOf } from '../src/against.ts';
import { answered, offersTo } from '../src/offers.ts';
import { seenOf, type Draft } from '../src/draft.ts';
import { withCount } from '../src/economyOrders.ts';
import { idleSpots, type IdleSpot } from '../src/idleSpots.ts';
import { begin, type Party } from '../src/party.ts';
import { openTechs, withResearch } from '../src/researchOrders.ts';
import { freeHolds, withLot } from '../src/tradeOrders.ts';
import { aheadOf } from '../src/turnAhead.ts';
import { report } from '../src/turnReport.ts';
import { GROUPS, PARTS, groupOf } from '../src/turnParts.ts';
import { findWorld } from './world.ts';

const start = (): Party => begin(findWorld(1), 'england');
const idle = (p: Party): IdleSpot[] => idleSpots(p, aheadOf(seenOf(p), p.draft, p.me));
const ids = (p: Party): string[] => idle(p).map((s) => s.id);
/** Партия с другим состоянием модуля. */
const having = (p: Party, module: string, state: unknown): Party => ({ ...p, game: { ...p.game, state: { ...p.game.state, modules: { ...p.game.state.modules, [module]: state } } } as Party['game'] });
const rich = (p: Party): Party => {
  const stock = p.game.state.modules[STOCK] as StockState;
  return having(p, STOCK, { ...stock, [p.me]: { ...stock[p.me]!, money: 9000, lumber: 20, castIron: 20, cloth: 20 } });
};

test('Вкладки конца хода — как в игре: каждый раздел ровно в одной', () => {
  assert.deepEqual(GROUPS.map((g) => g.title), ['Сводка', 'Хозяйство', 'Рынок', 'Наука', 'Страны', 'Карта']);
  assert.deepEqual(GROUPS.flatMap((g) => [...g.parts]).sort(), PARTS.map((p) => p.id).sort());
  assert.equal(groupOf('haul'), 'economy');
});

test('Простой: свободное место в науке видно, пока его не заняли', () => {
  let p = rich(start());
  const free = (): number => idle(p).find((s) => s.id === 'science' && s.note === 'мест свободно')?.count ?? 0;
  const before = free();
  assert.ok(before > 0);
  const tech = openTechs(seenOf(p), p.draft, p.me)[0]!;
  p = { ...p, draft: withResearch(seenOf(p), p.draft, p.me, tech, 0) };
  assert.equal(free(), before - 1);
});

test('Простой: верфь — только когда корабль по карману и ни один не заказан', () => {
  const p = rich(start());
  const yard = idle(p).find((s) => s.id === 'yard')!;
  assert.ok(yard);
  const kind = yard.sign.split('/')[1] as ShipKind;
  const draft: Draft = withCount(seenOf(p), p.draft, p.me, { order: 'build', of: kind }, 1);
  assert.ok(!ids({ ...p, draft }).includes('yard'));
  const stock = p.game.state.modules[STOCK] as StockState;
  assert.ok(!ids(having(p, STOCK, { ...stock, [p.me]: { ...stock[p.me]!, lumber: 0, castIron: 0, cloth: 0 } })).includes('yard'));
});

test('Простой: трюмы пусты, пока сделки их не займут', () => {
  const p = rich(start());
  const free = freeHolds(seenOf(p), p.draft, p.me);
  assert.ok(free > 0);
  const spot = idle(p).find((s) => s.id === 'holds');
  if (spot) assert.equal(spot.count, free);
  const full = { ...p, draft: withLot(seenOf(p), p.draft, p.me, 'bids', 'timber', free) };
  assert.ok(!ids(full).includes('holds'));
});

test('Конец хода: предложенный мир ещё можно принять и снять ответ', () => {
  const p = start();
  const state = p.game.state.modules[DIPLOMACY] as DiplomacyState;
  const events: GameEvent[] = [{ type: 'diplomacy/peaceOffered', data: { power: 'france', to: p.me } }];
  const now = { ...having(p, DIPLOMACY, { ...state, wars: [['france', p.me]], offers: [['france', p.me]] }), events };
  const [offer] = offersTo(now);
  assert.ok(offer!.verdict.ok && !offer!.taken);
  const yes = { ...now, draft: answered(now.draft, now.me, offer!, true) };
  assert.ok(offersTo(yes)[0]!.taken);
  assert.equal(offersTo({ ...yes, draft: answered(yes.draft, yes.me, offersTo(yes)[0]!, false) })[0]!.taken, false);
});

test('Против вас: кто что сделал — в итоге и на карте; своё и чужое — не в счёт', () => {
  const p = start();
  const war = (power: string, to: string): GameEvent => ({ type: 'diplomacy/war', data: { power, to, reason: 'own' } });
  assert.equal(foeOf(war('spain', p.me), p.me), 'spain');
  assert.equal(foeOf(war(p.me, 'spain'), p.me), null);
  assert.equal(foeOf(war('spain', 'france'), p.me), null);
  const events: GameEvent[] = [
    war('spain', p.me), war('spain', 'france'),
    { type: 'navy/battle', data: { zone: 1, seeker: 'spain', found: p.me, winner: 'spain', rounds: 1, ships: [] } },
  ];
  const now = { ...p, events };
  const foes = report(now).lines.filter((l) => l.foe);
  assert.deepEqual(foes.map((l) => [l.foe, l.bad, l.text]), [['spain', true, 'Война: Испания объявила вам войну'], ['spain', true, 'Морской бой: Испания напала — вы проиграли']]);
  const hits = hitsOf(now);
  assert.equal(hits[0]!.kind, 'war');
  assert.ok(hits.every((h) => h.foe === 'spain'));
});
