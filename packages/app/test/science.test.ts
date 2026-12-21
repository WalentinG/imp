// «Наука»: цель, «Авто» и полоса «Путь».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TechId } from '@imp/rules/content';
import { POLITICS, minorsLeft, type PoliticsState } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { PURSE, autoPlan, leftTo, pathTo, scienceMoney, studied } from '../src/autoStudy.ts';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn, findWorld, loadParty, saveParty, type Party } from '../src/party.ts';
import { science } from '../src/researchOrders.ts';
import { pathAround } from '../src/sciencePath.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
/** Та же партия, но в казне `money`. */
const withMoney = (party: Party, money: number): Party => {
  const stock = party.game.state.modules[STOCK] as StockState;
  return { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [STOCK]: { ...stock, [party.me]: { ...stock[party.me]!, money } } } } } };
};
const planOf = (party: Party): Record<string, number> => (party.draft.find((o) => o.order === 'research')?.plan as Record<string, number> | undefined) ?? {};
const planned = (party: Party): string[] => Object.keys((party.draft.find((o) => o.order === 'research')?.plan as object | undefined) ?? {});

test('Наука: «Авто» строит план по пути к цели игрока, после хода он в движке, цель и «Авто» остаются', () => {
  const party = studied(start(), { goal: 'modernForts', auto: true });
  const first = planned(party);
  assert.ok(first.length > 0 && first.every((id) => pathTo('modernForts').includes(id as TechId)));
  const next = endTurn(party);
  assert.deepEqual(next.study, { goal: 'modernForts', auto: true });
  assert.deepEqual(Object.keys(science(seenOf(next), next.me).plan).sort(), first.sort());
});

test('Наука: без «Авто» план не трогается, без цели «Авто» берёт цели бота страны', () => {
  assert.deepEqual(studied(start(), { goal: 'modernForts', auto: false }).draft, []);
  assert.ok(planned(studied(start(), { goal: null, auto: true })).length > 0);
});

test('Наука: изученная цель снимается', () => {
  const party = start();
  const known = science(seenOf(party), party.me).known[0]!;
  assert.equal(studied(party, { goal: known, auto: false }).study.goal, null);
});

test('Наука: цель и «Авто» живут в сохранении', () => {
  const party = studied(start(), { goal: 'bayonet', auto: true });
  assert.deepEqual(loadParty(saveParty(party)).study, party.study);
  const { study: _, ...old } = JSON.parse(saveParty(party));
  assert.deepEqual(loadParty(JSON.stringify(old)).study, { goal: null, auto: false });
});

test('Наука: путь — неизученные предшественники по шагам и что наука открывает', () => {
  const { before, after } = pathAround('modernForts', ['landEnclosure'], false);
  assert.ok(before.includes('siegeEngineering') && before.includes('university') && !before.includes('landEnclosure'));
  assert.ok(after.includes('heavyArtillery') && after.includes('nationalism'));
  assert.equal(leftTo(['landEnclosure'], 'modernForts'), before.length + 1);
  assert.ok(!pathAround('riverboats', [], false).before.includes('furTrapping'));
  assert.ok(pathAround('riverboats', [], true).before.includes('furTrapping'));
});

test('Наука: «Авто» берёт только то, что останется после прочих трат черновика, и оставляет в казне запас', () => {
  const poor = withMoney(start(), 800);
  const minor = minorsLeft(poor.game.state.settings, seenOf(poor).state.modules[POLITICS] as PoliticsState)[0]!;
  const spent = { ...poor, draft: [{ power: poor.me, order: 'consulate', minor }] };
  assert.equal(scienceMoney(spent), 800 - 500 - PURSE);
  const { cost } = autoPlan({ ...spent, study: { goal: 'bayonet', auto: true } });
  assert.ok(cost > 0 && cost <= 800 - 500 - PURSE, String(cost));
});

test('Наука: денег мало — сперва путь к цели, вклад частью, а не всё-или-ничего', () => {
  const plan = planOf(studied(withMoney(start(), PURSE + 60), { goal: 'bayonet', auto: true }));
  const paid = Object.entries(plan).filter(([, n]) => n > 0);
  assert.equal(paid.reduce((sum, [, n]) => sum + n, 0), 60);
  assert.ok(paid.every(([id]) => pathTo('bayonet').includes(id as TechId)));
});

test('Наука: наука пути к цели занимает место чужой цели, которой не хватило денег', () => {
  const party = withMoney(start(), PURSE + 40);
  const tech = party.game.state.modules[TECHNOLOGY] as TechnologyState;
  const busy = { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [TECHNOLOGY]: { ...tech, [party.me]: { ...tech[party.me]!, plan: { landEnclosure: 0, sawMill: 0, superiorHullDesign: 0 } } } } } } };
  const plan = planOf(studied(busy, { goal: 'bayonet', auto: true }));
  assert.equal(Object.keys(plan).length, 3);
  assert.ok('mineEngineering' in plan && Object.keys(plan).filter((id) => id === 'sawMill' || id === 'superiorHullDesign').length === 1);
  assert.equal(plan.landEnclosure, 40);
});
