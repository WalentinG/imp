// План партии и повадки: свод «Соперники», Ъ86–Ъ88.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARACTERS, HABIT_ODDS, PLANS, PLAN_ODDS, planOf, planned, type Habit, type Plan } from '../src/index.ts';
import { SIX } from '../tournament/maps.ts';

const COUNTRIES = Object.keys(PLAN_ODDS) as (keyof typeof PLAN_ODDS)[];
const GAMES = Array.from({ length: 2000 }, (_, i) => i + 1);

test('Ъ86: план — поправка к характеру страны; один номер партии — одни и те же планы', () => {
  for (const country of COUNTRIES) {
    const { press: _, pincer: __, raid: ___, betray: ____, ...rest } = planned(SIX, 7)[country]!;
    assert.deepEqual(rest, PLANS[planOf(country, 7)](CHARACTERS[country]), country);
  }
  assert.deepEqual(planned(SIX, 7), planned(SIX, 7));
  assert.notDeepEqual(planned(SIX, 7), planned(SIX, 8));
});

test('Ъ87: шансы планов у страны в сумме — 100, и планы выпадают так часто, как обещано', () => {
  for (const country of COUNTRIES) {
    const odds = PLAN_ODDS[country];
    assert.equal(Object.values(odds).reduce((a, b) => a + b, 0), 100, country);
    for (const plan of Object.keys(odds) as Plan[]) {
      const share = (100 * GAMES.filter((n) => planOf(country, n) === plan).length) / GAMES.length;
      assert.ok(Math.abs(share - odds[plan]) < 4, `${country}, ${plan}: ${share}`);
    }
  }
});

test('Ъ88: каждая повадка выпадает со своим шансом', () => {
  for (const country of COUNTRIES)
    for (const habit of Object.keys(HABIT_ODDS[country]) as Habit[]) {
      const share = (100 * GAMES.filter((n) => planned([country], n)[country]![habit]).length) / GAMES.length;
      assert.ok(Math.abs(share - HABIT_ODDS[country][habit]) < 4, `${country}, ${habit}: ${share}`);
    }
});
