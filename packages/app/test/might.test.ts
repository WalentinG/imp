import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { seenBy, type GameEvent } from '@imp/rules';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { provincesHeld } from '@imp/rules/modules/politics';
import { LAST_TURN, MEASURES, mightOf, ranked } from '../src/might.ts';
import { placeWords } from '../src/mightPage.ts';
import { begin, endTurn, politics, type Party } from '../src/party.ts';
import { start as overseas, ME, TRIBE } from './newWorld.ts';
import { findWorld } from './world.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
const withModule = (party: Party, name: string, state: unknown): Party => ({ ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [name]: state } } } });

test('Сила держав: в таблице все живые державы, своя отмечена, у каждой все показатели', () => {
  const party = start();
  const table = mightOf(party);
  assert.deepEqual(table.map((p) => p.id), party.game.state.settings.powers);
  assert.deepEqual(table.filter((p) => p.me).map((p) => p.id), [party.me]);
  for (const p of table) assert.deepEqual(Object.keys(p.marks), [...MEASURES]);
});

test('Сила держав: чужие полки, корабли, рабочие и науки открыты — числа по всей партии, а не глазами игрока', () => {
  const party = start();
  const { regiments } = party.game.state.modules[ARMY] as ArmyState;
  const { ships } = party.game.state.modules[NAVY] as NavyState;
  for (const { id, marks } of mightOf(party)) {
    assert.equal(marks.army.more, regiments.filter((r) => r.owner === id).length, `полки ${id}`);
    assert.equal(marks.army.n, 100 * marks.army.more!, 'целый полк — сила 100 (Ш14)');
    assert.equal(marks.navy.n + marks.merchant.more!, ships.filter((s) => s.owner === id).length, `корабли ${id}`);
    assert.ok(marks.labour.n > 0 && marks.labour.more! > 0, `рабочие и труд ${id}`);
    assert.equal(marks.land.n, provincesHeld(party.game.state.settings, politics(party.game), id));
    assert.equal(marks.land.more, 0);
  }
});

test('Сила держав: потрёпанный полк слабее целого, разбитый в силу и в число полков не идёт', () => {
  const party = start();
  const army = party.game.state.modules[ARMY] as ArmyState;
  const mine = army.regiments.filter((r) => r.owner === party.me);
  assert.ok(mine.length >= 2);
  const hurt = withModule(party, ARMY, { regiments: army.regiments.map((r) => (r === mine[0] ? { ...r, losses: 20 } : r === mine[1] ? { ...r, losses: 99 } : r)) });
  const { army: mark } = mightOf(hurt).find((p) => p.me)!.marks;
  assert.equal(mark.more, mine.length - 1);
  assert.equal(mark.n, 100 * (mine.length - 2) + 60);
});

test('Сила держав: место — сколько держав сильнее, плюс один; равные делят место; первым идёт сильнейший', () => {
  const party = start();
  const army = party.game.state.modules[ARMY] as ArmyState;
  const second = party.game.state.settings.powers[1]!;
  const kept = withModule(party, ARMY, { regiments: army.regiments.filter((r) => r.owner !== second) });
  const table = mightOf(kept);
  const places = table.map((p) => p.marks.army.place);
  assert.equal(Math.min(...places), 1);
  assert.equal(table.find((p) => p.id === second)!.marks.army.place, 1 + table.filter((p) => p.marks.army.n > 0).length);
  const order = ranked(table, 'army');
  assert.equal(order.at(-1)!.id, second);
  assert.deepEqual(order.map((p) => p.marks.army.n), [...order.map((p) => p.marks.army.n)].sort((a, b) => b - a));
  assert.ok(table.every((p) => p.marks.exports.place === 1), 'вывоза ещё нет ни у кого — все первые');
});

test('Сила держав: выпуск, вывоз и доходы из-за моря — по событиям прошлого хода; на первом ходу нули', () => {
  const party = start();
  for (const p of mightOf(party)) for (const m of LAST_TURN) assert.equal(p.marks[m].n, 0);
  const [a, b] = party.game.state.settings.powers as [string, string];
  const events: GameEvent[] = [
    { type: 'industry/produced', data: { power: a, goods: { lumber: 3, cloth: 2 } } },
    { type: 'trade/deal', data: { seller: a, buyer: b, good: 'cloth', count: 2, price: 150 } },
    { type: 'trade/deal', data: { seller: 'denmark', buyer: a, good: 'wool', count: 4, price: 90 } },
    { type: 'trade/profit', data: { power: b, country: 'inca', money: 70 } },
    { type: 'transport/riches', data: { power: b, goods: { gold: 1 }, money: 200 } },
  ];
  const table = mightOf({ ...party, events });
  const of = (id: string) => table.find((p) => p.id === id)!.marks;
  assert.deepEqual([of(a).industry.n, of(a).exports.n, of(a).overseas.n], [5, 300, 0]);
  assert.deepEqual([of(b).industry.n, of(b).exports.n, of(b).overseas.n], [0, 0, 270]);
  assert.deepEqual([of(a).exports.place, of(b).exports.place, of(b).overseas.place], [1, 2, 1]);
});

test('Сила держав: после хода с ботами у кого-то есть выпуск завода', () => {
  const party = start();
  const cast = byCountry(party.game.state.settings.powers);
  const next = endTurn(party, bot(seenBy(party.game, party.me), party.me, cast[party.me]));
  assert.ok(mightOf(next).some((p) => p.marks.industry.n > 0));
});

test('Сила держав: земля за морем — свои области Нового Света и области племени-колонии (Й37)', () => {
  const party = overseas();
  const state = politics(party.game);
  const lands = Object.values(state.owners).filter((owner) => owner === TRIBE).length;
  assert.ok(lands > 0);
  assert.equal(mightOf(party).find((p) => p.id === ME)!.marks.land.more, 0);
  const colony = withModule(party, 'politics', { ...state, colonies: { ...state.colonies, [TRIBE]: ME } });
  const { land } = mightOf(colony).find((p) => p.id === ME)!.marks;
  assert.equal(land.more, lands);
  assert.equal(land.n, provincesHeld(party.game.state.settings, state, ME) + lands);
});

test('Сила держав: место словами на ленте; у всех ноль — сравнивать нечего', () => {
  const party = start();
  const army = party.game.state.modules[ARMY] as ArmyState;
  const mine = army.regiments.filter((r) => r.owner !== party.me);
  assert.equal(placeWords(mightOf(withModule(party, ARMY, { regiments: mine })), 'army'), 'Вы шестые из шести');
  assert.equal(placeWords(mightOf(withModule(party, ARMY, { regiments: army.regiments.filter((r) => r.owner === party.me) })), 'army'), 'Вы первые из шести');
  assert.equal(placeWords(mightOf(party), 'exports'), 'Сравнить пока нечего');
});
