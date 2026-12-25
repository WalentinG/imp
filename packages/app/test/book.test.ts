import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Regiment } from '@imp/rules/modules/army';
import type { CiviliansState } from '@imp/rules/modules/civilians';
import type { NavyState, Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import type { Shelf } from '@imp/rules/modules/stock';
import type { Science } from '@imp/rules/modules/technology';
import { armyGroups, fleetGroups, refitToggle, unitRows, upgradeToggle } from '../src/bookRows.ts';
import { betterToggles } from '../src/forceBetter.ts';
import { check, orderOf, seenOf } from '../src/draft.ts';
import { draftMarks } from '../src/draftMarks.ts';
import { forceOrderOf, march, putForce } from '../src/forceOrders.ts';
import { begin, politics, type Party } from '../src/party.ts';
import { sleeping, waiting } from '../src/unitOrders.ts';
import { findWorld } from './world.ts';

/** Голландия в мире 1 с выданными полками вместо стартовых: рыцари (улучшаются в улан, «Организованные полки») и пикинёры в столице, лучники в другой области. */
const ME = 'holland';
function start(): Party {
  const party = begin(findWorld(1), ME);
  const { state, board } = party.game;
  const m = state.modules as unknown as { army: { regiments: Regiment[] }; stock: Record<string, Shelf>; technology: Record<string, Science>; civilians: CiviliansState };
  const capital = board.cells[capitalOf(politics(party.game), ME)!]!.province;
  const other = [...board.provinces.keys()].find((p) => p !== capital && politics(party.game).owners[p] === ME)!;
  const r = (kind: Regiment['kind'], province: number, i: number): Regiment => ({ id: `${ME}-${kind}-${i}`, owner: ME, kind, province, losses: 0, points: 0 });
  const regiments = [r('knights', capital, 1), r('knights', capital, 2), r('pikemen', capital, 1), r('bowmen', other, 1)];
  const known = [...m.technology[ME]!.known, 'organisedRegiments', 'landEnclosure', 'superiorHullDesign'];
  const modules = {
    ...state.modules,
    army: { regiments: [...m.army.regiments.filter((r) => r.owner !== ME), ...regiments] },
    technology: { ...m.technology, [ME]: { ...m.technology[ME]!, known } },
    stock: { ...m.stock, [ME]: { ...m.stock[ME]!, castIron: 20, horses: 1, lumber: 30, cloth: 10 } },
    civilians: { ...m.civilians, units: m.civilians.units.map((u, i) => (u.power === ME && i % 2 ? { ...u, asleep: true } : u)) },
  };
  return { ...party, game: { ...party.game, state: { ...state, modules } } };
}

test('Книга: полки по областям — имя области по городу, у каждой клетка для карты; «улучшить все» только где больше одного полка', () => {
  const party = start();
  const groups = armyGroups(seenOf(party), ME, []);
  assert.equal(groups.reduce((n, g) => n + g.items.length, 0), 4);
  const home = groups.find((g) => g.items.length === 3)!;
  assert.ok(home.at && !home.name.startsWith('№'));
  assert.ok(home.all, 'в столице три полка — есть «все»');
  assert.equal(groups.find((g) => g.items.length === 1)!.all, undefined);
});

test('Ш12: «улучшить» — приказ upgrade в черновике, вместе на все материалы; нет новее вида — нет и кнопки; повторное касание снимает', () => {
  const party = start();
  const seen = seenOf(party);
  const home = armyGroups(seen, ME, []).find((g) => g.items.length === 3)!;
  const [k1, k2, pike] = home.items;
  assert.equal(pike!.kind, 'pikemen');
  assert.equal(upgradeToggle(seen, ME, [], [pike!]), undefined, 'новее пикинёров ничего не открыто');
  const one = upgradeToggle(seen, ME, [], [k1!])!;
  assert.equal(one.to, 'lancers');
  assert.ok(one.verdict.ok);
  assert.deepEqual(one.next.map((o) => [o.order, o.regiments]), [['upgrade', [k1!.id]]]);
  // Лошадь одна: второго рыцаря вместе с первым уже не улучшить.
  const both = upgradeToggle(seen, ME, one.next, [k2!])!;
  assert.equal(both.verdict.ok, false);
  const all = armyGroups(seen, ME, []).find((g) => g.items.length === 3)!.all!;
  assert.equal(all.verdict.ok, false);
  assert.deepEqual(all.cost, { castIron: 2, horses: 2 });
  // Снова касание — приказа нет.
  const again = upgradeToggle(seen, ME, one.next, [k1!])!;
  assert.ok(again.on);
  assert.deepEqual(again.next, []);
});

test('Ш12: у полка один приказ — улучшение забирает его из похода, поход его забирает обратно', () => {
  const party = start();
  const seen = seenOf(party);
  const home = armyGroups(seen, ME, []).find((g) => g.items.length === 3)!;
  const [k1, , pike] = home.items.map((r) => r.id) as [string, string, string];
  const going = putForce([], march(ME, [k1, pike], 1));
  const up = upgradeToggle(seen, ME, going, [home.items[0]!])!;
  assert.deepEqual(up.next.map((o) => [o.order, o.regiments]), [['march', [pike]], ['upgrade', [k1]]]);
  const back = putForce(up.next, march(ME, [k1], 1));
  assert.equal(forceOrderOf(back, 'regiments', k1)?.order, 'march');
  assert.equal(back.filter((o) => o.order === 'upgrade').length, 0);
});

test('Щ9: «переделать» — только дома, в лучший открытый вид того же класса; в море кнопки нет', () => {
  const party = start();
  const seen = seenOf(party);
  const ships = (seen.state.modules.navy as NavyState).ships.filter((s) => s.owner === ME);
  const home = ships.find((s) => s.at === undefined && s.kind === 'carrack')!;
  const toggle = refitToggle(seen, ME, [], home)!;
  assert.equal(toggle.to, 'fluyte');
  assert.ok(toggle.verdict.ok, toggle.verdict.ok ? '' : toggle.verdict.reason);
  assert.deepEqual(toggle.next, [{ power: ME, order: 'refit', ships: [home.id], kind: 'fluyte' }]);
  assert.deepEqual(refitToggle(seen, ME, toggle.next, home)!.next, []);
  const away: Ship = { ...home, at: 1 };
  assert.equal(refitToggle(seen, ME, [], away), undefined);
  const groups = fleetGroups(seen, ME);
  assert.equal(groups[0]!.id, 'home');
  assert.equal(groups[0]!.name, 'В порту');
});

test('Щ9: книга флота — отмеченные корабли одного нового вида переделываются одним приказом, цена на всех; кого не переделать, пропущен', () => {
  const party = start();
  const seen = seenOf(party);
  const first = (seen.state.modules.navy as NavyState).ships.find((s) => s.owner === ME && s.at === undefined && s.kind === 'carrack')!;
  const [one, none] = [betterToggles(seen, ME, [], 'ships', [first, { ...first, id: 'away', at: 1 }]), betterToggles(seen, ME, [], 'ships', [{ ...first, at: 1 }])];
  assert.deepEqual(one.map((t) => t.to), ['fluyte']);
  assert.deepEqual(one[0]!.next, refitToggle(seen, ME, [], first)!.next);
  assert.deepEqual(none, []);
  const two = betterToggles(seen, ME, [], 'ships', [first, { ...first, id: 'second' }])[0]!;
  assert.deepEqual(two.next.map((o) => o.ships), [[first.id, 'second']]);
  assert.equal(two.cost.lumber, 2 * refitToggle(seen, ME, [], first)!.cost.lumber!);
});

test('Ш12: книга гарнизона — кнопка на каждый новый вид; новее вида нет — нет и кнопки', () => {
  const party = start();
  const seen = seenOf(party);
  const { items } = armyGroups(seen, ME, []).find((g) => g.items.length === 3)!;
  const all = betterToggles(seen, ME, [], 'regiments', items);
  assert.deepEqual(all.map((t) => [t.to, t.cost]), [['lancers', { castIron: 2, horses: 2 }]]);
  assert.deepEqual(betterToggles(seen, ME, [], 'regiments', items.filter((r) => r.kind === 'pikemen')), []);
});

test('Г6: «спать» и «распустить» — приказ отряду, второй заменяет первый, повторное касание снимает; спящий не ждёт приказа', () => {
  const party = start();
  const seen = seenOf(party);
  const rows = unitRows(seen, ME, []);
  const awake = rows.find((r) => !r.unit.asleep)!;
  const asleep = rows.find((r) => r.unit.asleep)!;
  assert.ok(awake.sleep.verdict.ok);
  const slept = awake.sleep.next;
  assert.deepEqual(slept, [{ power: ME, order: 'sleep', unit: awake.unit.id }]);
  const gone = unitRows(seen, ME, slept).find((r) => r.unit.id === awake.unit.id)!;
  assert.ok(gone.sleep.on);
  assert.deepEqual(gone.disband.next.map((o) => o.order), ['disband']);
  assert.deepEqual(gone.sleep.next, []);
  const ids = waiting(seen, [], ME).map((u) => u.id);
  assert.ok(ids.includes(awake.unit.id));
  assert.ok(!ids.includes(asleep.unit.id), 'спящего «Следующий» пропускает, будит его любой приказ');
});

test('Г6: касание спящего будит его — он снова ждёт приказа, без значка сна и без отметки приказа; настоящий приказ заменяет побудку', () => {
  const party = start();
  const seen = seenOf(party);
  const asleep = unitRows(seen, ME, []).find((r) => r.unit.asleep)!;
  assert.ok(sleeping(seen, [], ME).some((u) => u.id === asleep.unit.id));
  const woke = asleep.wake!;
  assert.deepEqual(woke, [{ power: ME, order: 'wake', unit: asleep.unit.id }]);
  assert.ok(check(seen, woke[0]!).ok);
  assert.ok(waiting(seen, woke, ME).some((u) => u.id === asleep.unit.id));
  assert.ok(!sleeping(seen, woke, ME).some((u) => u.id === asleep.unit.id));
  assert.equal(orderOf(woke, asleep.unit.id), undefined, 'побудка — не приказ');
  assert.deepEqual(draftMarks(seen, ME, woke), []);
  assert.equal(unitRows(seen, ME, woke).find((r) => r.unit.id === asleep.unit.id)!.wake, null);
  const slept = unitRows(seen, ME, woke).find((r) => r.unit.id === asleep.unit.id)!.sleep.next;
  assert.deepEqual(slept.map((o) => o.order), ['sleep']);
});
