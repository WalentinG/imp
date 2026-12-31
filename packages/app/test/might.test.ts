import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { seenBy, type GameEvent } from '@imp/rules';
import { REGIMENT_KINDS, eraOf, type RegimentKind } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { provincesHeld } from '@imp/rules/modules/politics';
import { LAST_TURN, MEASURES, mightOf, ranked } from '../src/might.ts';
import { chart, spread, stepOf } from '../src/mightChart.ts';
import { linesOf, type Point } from '../src/mightHistory.ts';
import { partsOf, plainTotal, totalOf } from '../src/mightTotal.ts';
import { placeWords } from '../src/mightPage.ts';
import { begin, endTurn, loadParty, politics, saveParty, type Party } from '../src/party.ts';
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

test('Сила держав: место словами на ленте; у всех ноль — все наравне', () => {
  const party = start();
  const army = party.game.state.modules[ARMY] as ArmyState;
  const mine = army.regiments.filter((r) => r.owner !== party.me);
  assert.equal(placeWords(mightOf(withModule(party, ARMY, { regiments: mine })), 'army'), 'Вы шестые из шести');
  assert.equal(placeWords(mightOf(withModule(party, ARMY, { regiments: army.regiments.filter((r) => r.owner === party.me) })), 'army'), 'Вы первые из шести');
  assert.equal(placeWords(mightOf(party), 'exports'), 'Все наравне');
});

test('Сила по годам: точка на каждый ход, с записью не теряется; старая запись начинает историю с текущего хода', () => {
  const party = endTurn(endTurn(start()));
  assert.deepEqual(party.history.map((p) => p.year), [1500, 1502, 1504]);
  const last = party.history.at(-1)!;
  assert.deepEqual(last.of, mightOf(party).map((p) => MEASURES.map((m) => p.marks[m].n)));
  assert.deepEqual(loadParty(saveParty(party)).history, party.history);
  const { history: _, ...old } = JSON.parse(saveParty(party));
  assert.deepEqual(loadParty(JSON.stringify(old)).history, [last]);
});

/** Точка, где у каждой державы все показатели равны `n`; `null` — пала. */
const point = (year: number, ...powers: (number | null)[]): Point => ({ year, of: powers.map((n) => (n === null ? [] : MEASURES.map(() => n))) });

test('Сила по годам: линия павшей державы кончается, остальные идут дальше', () => {
  const [a, b] = linesOf([point(1500, 3, 4), point(1502, 5, 1), point(1504, 6, null)], ['england', 'spain'], 'england', 'land');
  assert.deepEqual(a, { id: 'england', me: true, fallen: false, spots: [[1500, 3], [1502, 5], [1504, 6]] });
  assert.deepEqual(b, { id: 'spain', me: false, fallen: true, spots: [[1500, 4], [1502, 1]] });
  const drawn = chart([a!, b!], { pc: true, color: () => 'red', name: (id) => id });
  assert.equal(drawn.match(/class="mt-gone"/g)?.length, 1);
  assert.equal(drawn.match(/class="mt-end/g)?.length, 1);
  assert.doesNotMatch(drawn, /NaN|Infinity/);
});

test('Сила по годам: показатель за ход — среднее до пяти ходов, без первой точки: прошлого хода у неё нет', () => {
  const history = [0, 10, 0, 0, 0, 0, 20].map((n, i) => point(1500 + i * 2, n));
  assert.deepEqual(linesOf(history, ['england'], 'england', 'exports')[0]!.spots.map(([, n]) => n), [10, 5, 10 / 3, 2.5, 2, 4]);
  assert.deepEqual(linesOf(history, ['england'], 'england', 'army')[0]!.spots.map(([, n]) => n), [0, 10, 0, 0, 0, 0, 20]);
});

test('Сила по годам: деления круглые, флаги не наезжают и не выходят за лист', () => {
  assert.deepEqual([stepOf(3, 5), stepOf(12, 5), stepOf(1000, 5), stepOf(120, 7)], [1, 5, 200, 20]);
  assert.deepEqual(spread([10, 10, 95, 98], 20, 5, 100), [10, 30, 80, 100]);
});

const NOTHING = { regiments: [], warships: [], holds: 0, land: 0, workers: 0, sciences: 0 } as const;

test('Общая сила: очки складываются из войска, земли, флота, труда и наук; раненый полк слабее целого', () => {
  const parts = partsOf({ regiments: [{ kind: 'levies', strength: 100 }, { kind: 'pikemen', strength: 60 }], warships: ['sloop'], holds: 6, land: 4, workers: 5, sciences: 3 });
  assert.deepEqual(parts, { army: 16, land: 28, navy: 16, labour: 15, science: 3 });
  assert.equal(totalOf(parts), 78);
  assert.equal(totalOf(partsOf(NOTHING)), 0);
});

test('Общая сила: полк и корабль нового поколения стоят больше, показатель «Военная сила» эпох не различает', () => {
  const army = (kind: RegimentKind): number => partsOf({ ...NOTHING, regiments: [{ kind, strength: 100 }] }).army;
  assert.deepEqual([1, 2, 3, 4].map((era) => army(REGIMENT_KINDS.find((kind) => eraOf(kind) === era)!)), [10, 13, 16, 20]);
  assert.deepEqual((['galleon', 'shipOfTheLine', 'ironclad'] as const).map((kind) => partsOf({ ...NOTHING, warships: [kind] }).navy), [10, 13, 16]);
});

test('Общая сила: в таблице — сумма своих частей; в старте полки первой эпохи, и простой счёт даёт то же', () => {
  for (const { marks, parts } of mightOf(start())) {
    assert.equal(marks.total.n, totalOf(parts));
    assert.equal(marks.total.n, plainTotal({ army: marks.army.n, navy: marks.navy.n, merchant: marks.merchant.n, land: marks.land.n, labour: marks.labour.n, science: marks.science.n }));
  }
});

test('Общая сила по годам: у точек из девяти чисел она считается из них, у новых записана десятым', () => {
  const [army, navy, merchant, land, labour, science] = [300, 1, 6, 4, 5, 3];
  const old = [army, navy, merchant, land, labour, 9, science, 500, 70];
  const [line] = linesOf([{ year: 1500, of: [old] }, { year: 1502, of: [[...old, 111]] }], ['england'], 'england', 'total');
  assert.deepEqual(line!.spots, [[1500, 30 + 28 + 16 + 15 + 3], [1502, 111]]);
});
