// Угрозы: окно после новостей и строка «не устоит» перед концом хода (Ч1, Ю2, Щ42–Щ44).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { borders, coastTouches, seaZones } from '@imp/rules/board';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { idleSpots } from '../src/idleSpots.ts';
import { begin, type Party } from '../src/party.ts';
import { arrivals, fateWord, threatForce, threats } from '../src/threats.ts';
import { lettersOf } from '../src/threatWords.ts';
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
const landed = withGame(calm, { [POLITICS]: { ...politics, owners: { ...politics.owners, [next]: FOE } } });
const row = (party: Party, province = weak) => threats(party).find((t) => t.province === province);

test('враг у границы: область без полков не устоит, с сильным гарнизоном — устоит; без войны угрозы нет', () => {
  const near = withGame(landed, army(troop(FOE, next, 1), troop(FOE, next, 2)));
  assert.deepEqual(threats(near), []);
  const bare = row(warring(near))!;
  assert.deepEqual([bare.near, bare.ours, bare.falls], [2, 0, true]);
  assert.equal(threatForce(bare), 'Испания: у границы 2 полка');
  assert.deepEqual([bare.army, bare.guard], [['guards', 'guards'], []]);
  const [letter] = lettersOf([bare], []);
  assert.match(letter!.text, /^У самой границы стоят полки Испании, числом два\. Напасть могут уже этим ходом\. В городе ни одного нашего полка, /);
  assert.deepEqual([letter!.verdict, letter!.grave], ['Если ударят, города нам не удержать!', true]);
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

test('десант: считаются полки из портов врага, не больше трюмов; полков в портах нет — область устоит', () => {
  const zone = seaZones(board).cells.map((_, i) => i + 1).find((z) => mine.some((p) => coastTouches(board, p, z)))!;
  const to = mine.find((p) => coastTouches(board, p, zone))!;
  const ships = (modules[NAVY] as NavyState).ships.map((s) => (s.owner === FOE ? { ...s, at: zone, mission: { kind: 'landing', courage: 'normal', to } } : s));
  const port = board.cells[capitalOf(politics, FOE)]!.province;
  const fleet = withGame(warring(calm), { [NAVY]: { ships }, ...army(troop(FOE, port, 1), troop(FOE, port, 2), troop(FOE, port, 3), troop(FOE, port, 4)) });
  const threat = row(fleet, to)!;
  assert.equal(threat.falls, true);
  assert.equal(threatForce(threat), `Испания: с моря до ${threat.landing!.room} полков`);
  assert.match(lettersOf([threat], [])[0]!.text, /^У берега брос(ил|или) якорь корабл(ь|и) Испании.* может быть до \S+ полков\./);
  assert.equal(row(withGame(fleet, army()), to)!.falls, false);
});

test('без войны говорим только о полках, которые подошли к границе в этот ход', () => {
  const near = withGame(landed, army(troop(FOE, next, 1)));
  assert.deepEqual(arrivals({ ...near, events: [] }), []);
  const moved = { ...near, events: [{ type: 'army/marched', data: { power: FOE, regiments: [`${FOE}-guards-1`], from: 1, to: next } }] };
  assert.ok(arrivals(moved).some((a) => a.province === weak && a.near === 1));
  assert.deepEqual(arrivals(warring(moved)), []);
});
