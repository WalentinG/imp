import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '@imp/rules';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import type { Shelf } from '@imp/rules/modules/stock';
import { civilians } from '../src/cellInfo.ts';
import { check, seenOf } from '../src/draft.ts';
import { labor, shelfOf, shortages, spending } from '../src/economyNeeds.ts';
import { countOf, industry, more, planOf, withCount, type Line } from '../src/economyOrders.ts';
import { begin, endTurn, findWorld, loadParty, saveParty, type Party } from '../src/party.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
/** Партия, где у игрока на складе прибавлено `extra` и известны науки `known`: на старте нет ни сырья, ни права учить. */
function rich(extra: Partial<Shelf>, known: string[] = []): Party {
  const party = start();
  const { state } = party.game;
  const { stock, technology } = state.modules as unknown as { stock: Record<string, Shelf>; technology: Record<string, { known: string[] }> };
  const shelf = { ...stock[party.me]! };
  for (const [good, n] of Object.entries(extra) as [keyof Shelf, number][]) shelf[good] += n;
  const science = { ...technology[party.me]!, known: [...technology[party.me]!.known, ...known] };
  const modules = { ...state.modules, stock: { ...stock, [party.me]: shelf }, technology: { ...technology, [party.me]: science } };
  return { ...party, game: { ...party.game, state: { ...state, modules } } };
}
/** Несколько строк черновика разом. */
const give = (party: Party, ...lines: [Line, number][]): Party =>
  lines.reduce((p, [line, n]) => ({ ...p, draft: withCount(seenOf(p), p.draft, p.me, line, n) }), party);
const orders = (party: Party, order: string): Order[] => party.draft.filter((o) => o.order === order);

const LUMBER: Line = { order: 'produce', of: 'lumber' };
const PAPER: Line = { order: 'produce', of: 'paper' };
const RECRUIT: Line = { order: 'recruit', of: '' };
const APPRENTICE: Line = { order: 'train', of: 'apprentice' };
const BUILDER: Line = { order: 'hire', of: 'builder' };
const LEVIES: Line = { order: 'enlist', of: 'levies' };
const CARRACK: Line = { order: 'build', of: 'carrack' };

test('Часть 6: правило замены — план, приём и обучение по одному приказу, полк и корабль по одному на вид, отряды по приказу на каждый', () => {
  const party = give(rich({ timber: 8 }), [LUMBER, 1], [PAPER, 1], [LUMBER, 2], [RECRUIT, 1], [RECRUIT, 2], [APPRENTICE, 1], [BUILDER, 2], [LEVIES, 1], [LEVIES, 2], [CARRACK, 1]);
  assert.deepEqual(orders(party, 'produce'), [{ power: party.me, order: 'produce', plan: { lumber: 2, paper: 1 } }]);
  assert.deepEqual(orders(party, 'recruit'), [{ power: party.me, order: 'recruit', count: 2 }]);
  assert.deepEqual(orders(party, 'train'), [{ power: party.me, order: 'train', plan: { apprentice: 1 } }]);
  assert.equal(orders(party, 'hire').length, 2);
  assert.deepEqual(orders(party, 'enlist'), [{ power: party.me, order: 'enlist', kind: 'levies', count: 2 }]);
  assert.equal(countOf(seenOf(party), party.draft, party.me, BUILDER), 2);
  assert.deepEqual(give(party, [LUMBER, 0], [PAPER, 0], [RECRUIT, 0], [APPRENTICE, 0], [BUILDER, 0], [LEVIES, 0], [CARRACK, 0]).draft, []);
});

test('Часть 6: приказы хозяйства не трогают приказы отрядов и входят в сохранение', () => {
  const move: Order = { power: start().me, order: 'move', unit: 'x', x: 1, y: 1 };
  const party = give({ ...start(), draft: [move] }, [RECRUIT, 1], [BUILDER, 1]);
  assert.deepEqual(party.draft[0], move);
  assert.deepEqual(loadParty(saveParty(party)).draft, party.draft);
});

test('Часть 6: сменён план — он держится на следующий ход без приказа, а тот же план приказа не требует', () => {
  const given = give(rich({ timber: 8 }), [LUMBER, 1]);
  const after = endTurn(given);
  assert.equal(shelfOf(seenOf(after), after.me).lumber, shelfOf(seenOf(given), given.me).lumber + 1);
  assert.deepEqual(planOf(seenOf(after), after.draft, after.me), { lumber: 1 });
  assert.deepEqual(give(after, [LUMBER, 2], [LUMBER, 1]).draft, []);
});

test('Часть 6: принят и обучен рабочий', () => {
  const given = give(rich({}, ['apprenticeWorkers']), [RECRUIT, 1], [APPRENTICE, 1]);
  const { peasant, apprentice } = industry(seenOf(endTurn(given))).workers[given.me]!;
  assert.deepEqual([peasant.total, apprentice.total], [4, 1]);
});

test('Часть 6: наняты отряд, полк и корабль', () => {
  const given = give(rich({ cloth: 4 }), [BUILDER, 1], [LEVIES, 1], [CARRACK, 1]);
  const [before, after] = [seenOf(given), seenOf(endTurn(given))];
  const builders = (seen: typeof before): number => civilians(seen).units.filter((u) => u.power === given.me && u.kind === 'builder').length;
  const levies = (seen: typeof before): number => (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === given.me && r.kind === 'levies').length;
  const ships = (seen: typeof before): number => (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === given.me).length;
  assert.deepEqual([builders(after) - builders(before), levies(after) - levies(before), ships(after) - ships(before)], [1, 1, 1]);
  assert.equal(industry(after).workers[given.me]!.peasant.total, 2);
});

test('Часть 6: доступность и причина — из check; закрытое наукой обучение названо', () => {
  const party = start();
  const seen = seenOf(party);
  assert.deepEqual(more(seen, party.draft, party.me, APPRENTICE), check(seen, { power: party.me, order: 'train', plan: { apprentice: 1 } }));
  assert.equal(more(seen, party.draft, party.me, APPRENTICE).ok, false);
  assert.deepEqual(more(seen, party.draft, party.me, LUMBER), { ok: false, reason: 'не хватает сырья' });
  assert.equal(more(seen, party.draft, party.me, RECRUIT).ok, true);
});

test('Часть 6: нехватка видна до конца хода — каждый приказ проходит check, а вместе на ткань не хватает', () => {
  // Доплата слабым (Ь26) бывает и тканью, а здесь её ровно четыре.
  const cloth = (start().game.state.modules.stock as Record<string, Shelf>)[start().me]!.cloth;
  const party = give(rich({ cloth: 4 - cloth }), [RECRUIT, 1], [LEVIES, 1], [CARRACK, 1]);
  const seen = seenOf(party);
  assert.equal(party.draft.every((order) => check(seen, order).ok), true);
  assert.equal(spending(seen, party.draft, party.me).cloth, 5);
  assert.deepEqual(shortages(seen, party.draft, party.me), [{ what: 'ткань', need: 5, have: 4 }]);
  assert.deepEqual(shortages(seen, [], party.me), []);
});

test('Часть 6: нехватка труда и крестьян — ушедшие в полки не работают', () => {
  const party = give(rich({ timber: 8, cloth: 20 }), [LUMBER, 2], [LEVIES, 3]);
  const seen = seenOf(party);
  assert.deepEqual(labor(seen, party.draft, party.me), { have: 1, asked: 4 });
  assert.deepEqual(shortages(seen, party.draft, party.me), [{ what: 'труд', need: 4, have: 1 }]);
  assert.deepEqual(shortages(seen, give(party, [CARRACK, 2]).draft, party.me).map((s) => s.what), ['крестьяне', 'труд']);
});
