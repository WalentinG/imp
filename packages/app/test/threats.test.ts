// Угрозы: окно после новостей и строка «не устоит» перед концом хода (Ч1, Ю2, Щ42–Щ44).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { borders, cellAt, coastTouches, seaZones } from '@imp/rules/board';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { dangersOf } from '../src/dangerMarks.ts';
import { mapData } from '../src/mapData.ts';
import { idleSpots } from '../src/idleSpots.ts';
import { begin, type Party } from '../src/party.ts';
import { arrivals, fateWord, threatForce, threats } from '../src/threats.ts';
import { dispatches, type Letter, type Roll } from '../src/threatWords.ts';
import { prowlers } from '../src/capitalAlarm.ts';
import { march } from '../src/forceOrders.ts';
import { findWorld } from './world.ts';

const FOE = 'spain';
const calm = begin(findWorld(1), 'england');
const { board } = calm.game;
const modules = calm.game.state.modules;
const politics = modules[POLITICS] as PoliticsState;
const home = board.cells[capitalOf(politics, calm.me)]!.province;
const mine = Object.keys(politics.owners).map(Number).filter((p) => politics.owners[p] === calm.me);
const withGame = (party: Party, more: object): Party => ({ ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, ...more } } } });
const warring = (party: Party): Party => withGame(party, { [DIPLOMACY]: { ...(modules[DIPLOMACY] as DiplomacyState), wars: [[calm.me, FOE]] } });
const army = (...regiments: Regiment[]): object => ({ [ARMY]: { regiments } });
const troop = (owner: string, province: number, n: number, kind: Regiment['kind'] = 'guards'): Regiment => ({ id: `${owner}-${kind}-${n}`, owner, kind, province, losses: 0, points: 0 }) as Regiment;
/** Слабая область и её соседка, которую отдаём Испании: у англичан остров, чужих соседей по суше нет. */
const weak = mine.find((p) => p !== home && mine.some((q) => q !== home && borders(board, p, q)))!;
const next = mine.find((q) => q !== home && borders(board, weak, q))!;
const beside = mine.find((q) => q !== home && borders(board, home, q))!;
const civil = modules[CIVILIANS] as CiviliansState;
/** У слабой области форта нет: без пушек стену не взять (Ч9), а враг здесь — одна пехота. */
const bare = Object.fromEntries(Object.entries(civil.forts).filter(([town]) => Number(town) !== board.provinces.get(weak)!.town));
const landed = withGame(calm, { [POLITICS]: { ...politics, owners: { ...politics.owners, [next]: FOE } }, [CIVILIANS]: { ...civil, forts: bare } });
const row = (party: Party, province = weak) => threats(party).find((t) => t.province === province);

test('враг у границы: область без полков не устоит, с сильным гарнизоном — устоит; без войны угрозы нет', () => {
  const near = withGame(landed, army(troop(FOE, next, 1), troop(FOE, next, 2)));
  assert.deepEqual(threats(near), []);
  const bare = row(warring(near))!;
  assert.deepEqual([bare.near, bare.ours, bare.falls], [2, 0, true]);
  assert.equal(threatForce(bare), 'Испания: у границы 2 полка');
  assert.deepEqual([bare.army, bare.guard], [['guards', 'guards'], []]);
  const [letter] = dispatches([bare], [], home) as [Letter];
  assert.equal(letter!.lines[0], 'Испания — 2 полка у границы.');
  assert.match(letter!.lines[1]!, /^В городе полков нет, /);
  assert.deepEqual([letter!.verdict, letter!.grave], ['Если нападут этим ходом, город не удержать.', true]);
  const held = withGame(warring(near), army(troop(FOE, next, 1), ...[1, 2, 3, 4, 5].map((n) => troop(calm.me, weak, n))));
  assert.equal(row(held)!.falls, false);
  assert.deepEqual([fateWord(bare), fateWord(row(held)!), fateWord({ risk: 40 })], ['Не устоит', 'Устоит', 'Может пасть']); // Ч17
});

test('конец хода: слабая область — первой строкой, пока полки не пришли по приказу; крепкая — нет', () => {
  const guard = [1, 2, 3, 4, 5].map((n) => troop(calm.me, home, n));
  const party = withGame(warring(landed), army(troop(FOE, next, 1), troop(FOE, next, 2), ...guard));
  const lines = (p: Party) => idleSpots(p).filter((s) => s.id === 'threat' && s.province === weak);
  assert.equal(idleSpots(party)[0]!.id, 'threat');
  assert.deepEqual(lines(party).map((s) => [/^Не устоит: /.test(s.title), s.note]), [[true, 'Испания: у границы 2 полка']]);
  assert.deepEqual(lines({ ...party, draft: [march(calm.me, guard.map((r) => r.id), weak)] }), []);
});

test('конец хода: наём, улучшение и форт к бою не поспевают — область всё ещё под угрозой, но лист о них говорит', () => {
  const party = withGame(warring(withGame(calm, { [POLITICS]: { ...politics, owners: { ...politics.owners, [beside]: FOE } } })), army(...[1, 2, 3, 4, 5, 6].map((n) => troop(FOE, beside, n)), troop(calm.me, home, 1, 'pikemen')));
  const at = board.cells[board.provinces.get(home)!.town!]!;
  const engineer = (modules[CIVILIANS] as CiviliansState).units.find((u) => u.power === calm.me && u.kind === 'engineer')!;
  const spot = (draft: Party['draft']) => idleSpots({ ...party, draft }).find((s) => s.id === 'threat' && s.province === home)!;
  assert.equal(spot([]).late, '');
  assert.equal(spot([{ power: calm.me, order: 'enlist', kind: 'pikemen', count: 2 }]).late, 'к бою не поспеют: 2\u00a0полка');
  assert.equal(spot([{ power: calm.me, order: 'upgrade', regiments: [`${calm.me}-pikemen-1`] }, { power: calm.me, order: 'fort', unit: engineer.id, x: at.x, y: at.y }]).late, 'к бою не поспеют: улучшение, форт');
});

test('город, который враг возьмёт, назван; послал полки — уже нет; снимок называет врагов', () => {
  const guard = [1, 2, 3, 4, 5].map((n) => troop(calm.me, home, n));
  const party = withGame(warring(landed), army(troop(FOE, next, 1), troop(FOE, next, 2), ...guard));
  const marks = (p: Party) => dangersOf(threats(p)).filter(({ town }) => cellAt(board, town.x, town.y)!.province === weak);
  const [mark, ...rest] = marks(party);
  assert.deepEqual([mark!.grave, rest.length], [true, 0]);
  assert.deepEqual(marks({ ...party, draft: [march(calm.me, guard.map((r) => r.id), weak)] }), []);
  assert.deepEqual([mapData(party.game, calm.me).board.foes, mapData(calm.game, calm.me).board.foes], [[FOE], []]);
});

test('десант: считаются полки из портов врага, не больше трюмов; полков в портах нет — область устоит', () => {
  const zone = seaZones(board).cells.map((_, i) => i + 1).find((z) => mine.some((p) => coastTouches(board, p, z)))!;
  const to = mine.find((p) => coastTouches(board, p, zone))!;
  const ships = (modules[NAVY] as NavyState).ships.map((s) => (s.owner === FOE ? { ...s, at: zone, mission: { kind: 'landing', courage: 'normal', to } } : s));
  const port = board.cells[capitalOf(politics, FOE)]!.province;
  const fleet = withGame(warring(calm), { [NAVY]: { ships }, ...army(troop(FOE, port, 1), troop(FOE, port, 2), troop(FOE, port, 3), troop(FOE, port, 4)) });
  const threat = row(fleet, to)!;
  assert.equal(threat.falls, true);
  assert.equal(threatForce(threat), `Испания: с моря до ${threat.landing!.room} полков`);
  assert.match((dispatches([threat], [], home)[0] as Letter).lines[0]!, /^Испания — \d+ корабл\S+ на якоре, на борту до \d+ полк(а|ов)\.$/);
  assert.equal(row(withGame(fleet, army()), to)!.falls, false);
});

test('без войны говорим только о полках, которые подошли к границе в этот ход', () => {
  const near = withGame(landed, army(troop(FOE, next, 1)));
  assert.deepEqual(arrivals({ ...near, events: [] }), []);
  const moved = { ...near, events: [{ type: 'army/marched', data: { power: FOE, regiments: [`${FOE}-guards-1`], from: 1, to: next } }] };
  assert.ok(arrivals(moved).some((a) => a.province === weak && a.near === 1));
  assert.deepEqual(arrivals(warring(moved)), []);
});

test('донесения: столица — своим листом и первой, остальные области — одним листом, опасные сверху; одна область — обычным', () => {
  const near = withGame(warring(landed), army(troop(FOE, next, 1), troop(FOE, next, 2)));
  const bare = row(near)!;
  const at = (province: number, risk: number) => ({ ...bare, province, name: `№ ${province}`, risk });
  const [first, second, ...more] = dispatches([at(901, 5), at(902, 90), at(home, 50)], [], home) as [Letter, Roll];
  assert.deepEqual([first.head, first.capital, more.length], ['Столица в опасности', true, 0]);
  assert.deepEqual([second.head, second.rows.map((r) => [r.name, r.fate])], ['Границы под угрозой', [['№ 902', 'Не устоит'], ['№ 901', 'Устоит']]]);
  assert.deepEqual(dispatches([bare], [], home).map((l) => l.head), [`${bare.name} под угрозой`]);
});

test('столица: вражеский флот у берега — тревога и без высадки; без войны, вдали и дома — нет', () => {
  const zone = seaZones(board).cells.map((_, i) => i + 1).find((z) => coastTouches(board, home, z))!;
  const far = seaZones(board).cells.map((_, i) => i + 1).find((z) => !coastTouches(board, home, z))!;
  const fleet = (at: number | undefined): Party => {
    const ships = (modules[NAVY] as NavyState).ships.map(({ at: _, ...s }) => (s.owner === FOE && at !== undefined ? { ...s, at, mission: { kind: 'patrol', courage: 'normal' } } : s));
    return withGame(calm, { [NAVY]: { ships }, ...army() });
  };
  const near = warring(fleet(zone));
  assert.deepEqual(prowlers(near).map((p) => p.foe), [FOE]);
  for (const quiet of [fleet(zone), warring(fleet(far)), warring(fleet(undefined))]) assert.deepEqual(prowlers(quiet), []);
});
