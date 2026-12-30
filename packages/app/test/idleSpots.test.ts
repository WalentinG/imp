import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { borders, coastTouches, seaZones } from '@imp/rules/board';
import type { ShipKind } from '@imp/rules/content';
import { POLITICS, capitalOf, cellsOf, type PoliticsState } from '@imp/rules/modules/politics';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { TRANSPORT, type TransportState } from '@imp/rules/modules/transport';
import { foodBudget } from '../src/foodBudget.ts';
import { filled } from '../src/holdFill.ts';
import { holdSplitOf } from '../src/holdSplit.ts';
import { stalled } from '../src/shortage.ts';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { foeOf, hitsOf } from '../src/against.ts';
import { answered, offersTo } from '../src/offers.ts';
import { check, seenOf } from '../src/draft.ts';
import { withCount } from '../src/economyOrders.ts';
import { idleSpots, type IdleSpot } from '../src/idleSpots.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { openTechs, stepOf, withResearch } from '../src/researchOrders.ts';
import { report } from '../src/turnReport.ts';
import { findWorld } from './world.ts';

const start = (): Party => begin(findWorld(1), 'england');
const idle = (p: Party): IdleSpot[] => idleSpots(p);
const ids = (p: Party): string[] => idle(p).map((s) => s.id);
/** Партия с другим состоянием модуля. */
const having = (p: Party, module: string, state: unknown): Party => ({ ...p, game: { ...p.game, state: { ...p.game.state, modules: { ...p.game.state.modules, [module]: state } } } as Party['game'] });
const rich = (p: Party): Party => {
  const stock = p.game.state.modules[STOCK] as StockState;
  return having(p, STOCK, { ...stock, [p.me]: { ...stock[p.me]!, money: 9000, lumber: 20, castIron: 20, cloth: 20 } });
};

test('Простой: свободное место в науке видно, пока его не заняли', () => {
  let p = rich(start());
  const free = (): number => idle(p).find((s) => s.title === 'Есть место для науки')?.count ?? 0;
  const before = free();
  assert.ok(before > 0);
  const tech = openTechs(seenOf(p), p.draft, p.me)[0]!;
  p = { ...p, draft: withResearch(seenOf(p), p.draft, p.me, tech, 0) };
  assert.equal(free(), before - 1);
});

test('Простой: нечем исправить — не показано: нет денег на науку, нет сырья рабочим, нет свободных трюмов грузу', () => {
  const p = start();
  const stock = p.game.state.modules[STOCK] as StockState;
  const empty = having(p, STOCK, { ...stock, [p.me]: Object.fromEntries(Object.keys(stock[p.me]!).map((good) => [good, 0])) });
  assert.ok(!ids(empty).includes('science'));
  assert.ok(!ids(empty).includes('workers'));
  assert.ok(ids(having(p, STOCK, { ...stock, [p.me]: { ...stock[p.me]!, timber: 20, money: 9000 } })).includes('workers'), 'сырьё есть — рабочие свободны');
  const navy = p.game.state.modules[NAVY] as NavyState;
  const ashore = ids(having(p, NAVY, { ...navy, ships: navy.ships.filter((s) => s.owner !== p.me) }));
  assert.ok(!ashore.includes('cargo'));
});

/** Своё деление трюмов, что помнит движок. */
const dividing = (p: Party, split: Record<string, number>): Party => having(p, TRANSPORT, { ...(p.game.state.modules[TRANSPORT] as TransportState), split: { ...(p.game.state.modules[TRANSPORT] as TransportState).split, [p.me]: split } });
/** Порты у моря и выработка на всей своей земле: груза в портах больше, чем трюмов. */
const loaded = (): Party => {
  const p = rich(start());
  const { board, state } = p.game;
  const politics = state.modules[POLITICS] as PoliticsState;
  const land = state.modules[CIVILIANS] as CiviliansState;
  const own = cellsOf(board, politics, p.me);
  const dry = (c: number): boolean => !!board.cells[c]!.terrain && !board.cells[c]!.terrain!.water;
  const coast = own.filter((c) => c !== capitalOf(politics, p.me) && dry(c) && board.cells[c]!.neighbors.some((n) => board.cells[n]!.terrain?.water));
  return having(p, CIVILIANS, { ...land, ports: [...land.ports, ...coast], levels: { ...land.levels, ...Object.fromEntries(own.map((c) => [c, 2])) } });
};
test('Простой: корабль — только когда груз ждёт, трюмы заняты, материалов хватает и ни один не заказан', () => {
  const p = loaded();
  const yard = idle(p).find((s) => s.id === 'yard')!;
  assert.ok(yard, 'трюмы заняты, груз ждёт');
  const kind = yard.pen as ShipKind;
  assert.ok(!ids({ ...p, draft: withCount(seenOf(p), p.draft, p.me, { order: 'build', of: kind }, 1) }).includes('yard'));
  const stock = p.game.state.modules[STOCK] as StockState;
  assert.ok(!ids(having(p, STOCK, { ...stock, [p.me]: { ...stock[p.me]!, lumber: 0 } })).includes('yard'));
});

test('Простой: трюмы пусты, а везти нечего — ни трюмов, ни корабля, ни рынка в письме нет', () => {
  const p = rich(start());
  const { rows, market } = holdSplitOf(seenOf(p), [], p.me);
  assert.ok(rows.length === 0 && market > 0);
  assert.ok(!ids(p).some((id) => ['yard', 'cargo'].includes(id)));
  assert.ok(!idle(p).some((s) => s.to === 'Рынок'));
});

test('Трюмы: пустые при ждущем грузе видны в письме, а в начале хода добирают его сами; деление поровну не трогается', () => {
  const p = dividing(loaded(), {});
  assert.ok(ids(p).includes('cargo'));
  const draft = filled(seenOf(p), [], p.me);
  assert.ok(check(seenOf(p), draft[0]!).ok, 'движок принимает');
  const now = holdSplitOf(seenOf(p), draft, p.me);
  assert.ok(now.used > 0 && (now.market === 0 || now.rows.every((r) => r.loaded === r.waiting)));
  assert.ok(!ids({ ...p, draft }).includes('cargo'));
  assert.deepEqual(filled(seenOf(loaded()), [], p.me), []);
  const next = endTurn(p);
  assert.ok(!ids(next).includes('cargo'));
});

test('Потери: еды нет — голодают, запаса на один ход — кончается, вдоволь — молчим', () => {
  const now = start();
  // Столица кормит стартовых едоков (П13), поэтому запас тает только у большого войска.
  const army = now.game.state.modules[ARMY] as ArmyState;
  const own = army.regiments.find((r) => r.owner === now.me)!;
  const p = having(now, ARMY, { ...army, regiments: [...army.regiments, ...Array.from({ length: 20 }, (_, i) => ({ ...own, id: `${own.id}-${i}` }))] });
  const stock = p.game.state.modules[STOCK] as StockState;
  const fed = (n: number): Party => having(p, STOCK, { ...stock, [p.me]: { ...stock[p.me]!, grain: n, meat: 0, fish: 0 } });
  const { net } = foodBudget(seenOf(fed(0)), [], p.me);
  assert.ok(net < 0, 'запас тает');
  assert.ok(ids(fed(0)).includes('hungry') && !ids(fed(0)).includes('food'));
  assert.ok(ids(fed(-net)).includes('food') && !ids(fed(-net)).includes('hungry'));
  assert.ok(!ids(fed(-net * 2)).some((id) => ['food', 'hungry'].includes(id)));
});

test('Потери: столица без полков — только когда у берега корабль врага или рядом его полк; война далеко, чужой корабль в мире, наняли полк — молчим', () => {
  const p = start();
  const army = p.game.state.modules[ARMY] as ArmyState;
  const bare = having(p, ARMY, { ...army, regiments: army.regiments.filter((r) => r.owner !== p.me) });
  const ties = p.game.state.modules[DIPLOMACY] as DiplomacyState;
  const atWar = (q: Party): Party => having(q, DIPLOMACY, { ...ties, wars: [['france', p.me]] });
  const { board, state } = p.game;
  const home = board.cells[capitalOf(state.modules[POLITICS] as PoliticsState, p.me)]!.province!;
  const zones = seaZones(board).cells.map((_, i) => i + 1);
  const navy = state.modules[NAVY] as NavyState;
  const fleet = (at: number): Party => having(bare, NAVY, { ...navy, ships: navy.ships.map((s) => (s.owner === 'france' ? { ...s, at, mission: { kind: 'hold' } } : s)) });
  const near = fleet(zones.find((z) => coastTouches(board, home, z))!);
  const war = atWar(near);
  assert.ok(ids(war).includes('capital'), 'корабль врага у берега');
  assert.ok(!ids(near).includes('capital'), 'мир');
  assert.ok(!ids(atWar(bare)).includes('capital'), 'война, но рядом никого');
  assert.ok(!ids(atWar(fleet([...zones].reverse().find((z) => !coastTouches(board, home, z))!))).includes('capital'), 'корабль далеко');
  const next = [...board.provinces.keys()].find((to) => borders(board, to, home))!;
  const guest = having(bare, ARMY, { ...army, regiments: army.regiments.filter((r) => r.owner !== p.me).map((r) => (r.owner === 'france' ? { ...r, province: next } : r)) });
  assert.ok(ids(guest).includes('capital'), 'чужой полк в соседней области');
  assert.ok(!ids({ ...war, draft: [{ power: p.me, order: 'enlist', kind: 'levies', count: 1 }] }).includes('capital'));
});

test('Потери: приказы уводят казну в долг — видно; в кредит науку не советуют', () => {
  const p = start();
  const stock = p.game.state.modules[STOCK] as StockState;
  const poor = having(p, STOCK, { ...stock, [p.me]: { ...stock[p.me]!, money: 1, limit: 5000 } });
  assert.ok(!ids(poor).some((id) => ['science', 'debt'].includes(id)));
  const tech = openTechs(seenOf(poor), [], p.me)[0]!;
  const debt = idle({ ...poor, draft: withResearch(seenOf(poor), [], p.me, tech, stepOf(tech)) }).find((s) => s.id === 'debt')!;
  assert.equal(debt.to, 'Наука');
  assert.ok(debt.count! > 0);
});

test('Ждут приказа: строителю и инженеру без материалов приказа не дать', () => {
  const p = start();
  const stock = p.game.state.modules[STOCK] as StockState;
  const bare = having(p, STOCK, { ...stock, [p.me]: Object.fromEntries(Object.keys(stock[p.me]!).map((good) => [good, 0])) });
  const full = having(p, STOCK, { ...stock, [p.me]: Object.fromEntries(Object.keys(stock[p.me]!).map((good) => [good, 99])) });
  const crew = (q: Party) => (seenOf(q).state.modules[CIVILIANS] as CiviliansState).units.filter((u) => u.power === q.me && ['builder', 'engineer'].includes(u.kind));
  assert.ok(crew(p).length > 0);
  assert.ok(crew(bare).every((u) => stalled(seenOf(bare), [], u)));
  assert.ok(crew(full).every((u) => !stalled(seenOf(full), [], u)));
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

test('лист «Перед концом хода»: у каждого совета есть рисунок пером', () => {
  const p = start();
  for (const party of [p, rich(p), having(p, STOCK, { ...(p.game.state.modules[STOCK] as StockState), [p.me]: { ...(p.game.state.modules[STOCK] as StockState)[p.me]!, grain: 0, meat: 0, fish: 0 } })])
    for (const { pen } of idle(party)) assert.ok(existsSync(new URL(`../art/letter/${pen}.webp`, import.meta.url)), pen);
});
