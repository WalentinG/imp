import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECH_IDS, isNewWorldTech } from '@imp/rules/content';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import type { Deal } from '@imp/rules/modules/trade';
import { check, seenOf } from '../src/draft.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { checkResearch, mostOf, openTechs, researchPlanOf, science, startOf, withResearch } from '../src/researchOrders.ts';
import { closedGood } from '../src/stockShelf.ts';
import { BRANCHES, chainsOf } from '../src/techFace.ts';
import { gives } from '../src/techText.ts';
import { checkDeal, dealOf, freeHolds, lotsOf, trade, tradePlanOf, withDeal, withLot } from '../src/tradeOrders.ts';
import { findWorld } from './world.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
const deals = (party: Party): Deal[] => party.events.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal);

test('Часть 7: план торговли — один приказ; план, равный плану движка, приказа не требует', () => {
  const party = start();
  const seen = seenOf(party);
  const one = withLot(seen, [], party.me, 'bids', 'coal', 1);
  const two = withLot(seen, one, party.me, 'offers', 'paper', 2);
  assert.deepEqual(two, [{ power: party.me, order: 'trade', bids: { coal: 1 }, offers: { paper: 2 } }]);
  assert.deepEqual(withLot(seen, withLot(seen, two, party.me, 'bids', 'coal', 0), party.me, 'offers', 'paper', 0), []);
});

test('Часть 7: отказ рынка называет причину', () => {
  const party = start();
  const seen = seenOf(party);
  const reason = (draft: Party['draft'], good: string, n: number): string => {
    const verdict = checkDeal(seen, draft, party.me, good, n);
    return verdict.ok ? '' : verdict.reason;
  };
  assert.match(reason([], 'coal', -1), /на складе нет столько coal/);
  const three = ['coal', 'iron', 'wool'].reduce((draft, good) => withLot(seen, draft, party.me, 'bids', good, 1), [] as Party['draft']);
  assert.match(reason(three, 'tin', 1), /заявок больше 3/);
});

test('Часть 7: сделка — одно число: покупка и продажа товара друг друга заменяют, убавить можно всегда', () => {
  const party = start();
  const { me } = party;
  const seen = seenOf(party);
  const buy = withDeal(seen, [], me, 'paper', 2);
  assert.equal(dealOf(seen, buy, me, 'paper'), 2);
  const sell = withDeal(seen, buy, me, 'paper', -1);
  assert.deepEqual(sell, [{ power: me, order: 'trade', bids: {}, offers: { paper: 1 } }]);
  assert.deepEqual(withDeal(seen, sell, me, 'paper', 0), []);
  const tooMuch: Party['draft'] = [{ power: me, order: 'trade', bids: {}, offers: { paper: 99 } }];
  assert.equal(checkDeal(seen, tooMuch, me, 'paper', -100).ok, false);
  assert.equal(checkDeal(seen, tooMuch, me, 'paper', -98).ok, true);
  assert.ok(check(seen, withDeal(seen, tooMuch, me, 'paper', -98)[0]!).ok, 'убавленное движок принимает');
});

test('Часть 7: лишнее в плане одного товара не запрещает остальные: приказ урезает его до склада', () => {
  const party = start();
  const { me } = party;
  const seen = seenOf(party);
  const stale: Party['draft'] = [{ power: me, order: 'trade', bids: {}, offers: { paper: 99 } }];
  assert.equal(checkDeal(seen, stale, me, 'iron', 1).ok, true);
  assert.ok(check(seen, withDeal(seen, stale, me, 'iron', 1)[0]!).ok);
});

test('Часть 7: каждая наука стоит в одной цепочке одного раздела; без Нового Света его наук нет', () => {
  const all = (overseas: boolean): string[] => BRANCHES.flatMap((name) => chainsOf(name, overseas).flat());
  assert.deepEqual(all(true).sort(), [...TECH_IDS].sort());
  assert.deepEqual(all(false).sort(), TECH_IDS.filter((id) => !isNewWorldTech(id)).sort());
});

test('Часть 7: товар продан и куплен; план держится на следующий ход без новых касаний', () => {
  let party = start();
  const { me } = party;
  const draft = withLot(seenOf(party), withLot(seenOf(party), [], me, 'offers', 'paper', 2), me, 'bids', 'wool', 2);
  party = endTurn({ ...party, draft });
  assert.deepEqual(party.draft, []);
  assert.deepEqual(tradePlanOf(seenOf(party), party.draft, me), { bids: { wool: 2 }, offers: { paper: 2 } });
  let [sold, bought] = [0, 0];
  for (let turn = 0; turn < 12 && !(sold && bought); turn++) {
    for (const deal of deals(party)) if (deal.seller === me) sold += deal.count;
      else if (deal.buyer === me) bought += deal.count;
    party = endTurn(party);
  }
  assert.ok(sold > 0, 'продано');
  assert.ok(bought > 0, 'куплено');
  assert.ok(trade(seenOf(party)).prices.wool > 0);
});

test('Часть 7: наука открыта; план науки держится без новых касаний', () => {
  let party = start();
  const { me } = party;
  const [tech] = openTechs(seenOf(party), [], me);
  assert.ok(tech && gives(tech).length > 0);
  const begun = startOf(seenOf(party), [], me, tech);
  assert.deepEqual(begun, { money: mostOf(tech) });
  party = endTurn({ ...party, draft: withResearch(seenOf(party), [], me, tech, mostOf(tech)) });
  assert.deepEqual(researchPlanOf(seenOf(party), party.draft, me), { [tech]: mostOf(tech) });
  assert.ok((science(seenOf(party), me).saved[tech] ?? 0) > 0 || science(seenOf(party), me).known.includes(tech));
  for (let turn = 0; turn < 30 && !science(seenOf(party), me).known.includes(tech); turn++) party = endTurn(party);
  assert.ok(science(seenOf(party), me).known.includes(tech), 'наука открыта');
  assert.equal(tech in researchPlanOf(seenOf(party), party.draft, me), false);
});

test('Часть 7: отказ науки называет причину; снятый проект уходит из плана', () => {
  const party = start();
  const seen = seenOf(party);
  const [tech] = openTechs(seen, [], party.me);
  const verdict = checkResearch(seen, [], party.me, tech!, mostOf(tech!) + 1);
  assert.ok(!verdict.ok && /больше десятой части цены/.test(verdict.reason));
  const draft = withResearch(seen, [], party.me, tech!, 0);
  assert.deepEqual(draft, [{ power: party.me, order: 'research', plan: { [tech!]: 0 } }]);
  assert.deepEqual(withResearch(seen, draft, party.me, tech!, null), []);
});

test('Часть 7, Ф1: сделки вместе не больше свободных трюмов — лишнее не поставить, убавить можно', () => {
  const party = start();
  const { me } = party;
  const seen = seenOf(party);
  const free = freeHolds(seen, [], me);
  assert.ok(free > 0, 'у державы на старте есть трюмы');
  const full: Party['draft'] = [{ power: me, order: 'trade', bids: { coal: free }, offers: {} }];
  assert.equal(lotsOf(tradePlanOf(seen, full, me)), free);
  const more = checkDeal(seen, full, me, 'iron', 1);
  assert.equal(more.ok, false);
  assert.match(more.ok ? '' : more.reason, /свободные трюмы/);
  assert.equal(checkDeal(seen, full, me, 'coal', free + 1).ok, false);
  assert.equal(checkDeal(seen, full, me, 'coal', free - 1).ok, true);
});

test('Часть 7: неизученное на рынке не купить — то же правило, что в «Хозяйстве»; продать имеющееся можно', () => {
  const party = start();
  const { me } = party;
  const seen = seenOf(party);
  const tech = seen.state.modules[TECHNOLOGY] as TechnologyState;
  assert.equal(closedGood(tech, me, 'steel'), true, 'сталь до «Тигельной плавки» закрыта');
  assert.equal(closedGood(tech, me, 'coal'), true, 'уголь идёт только в сталь');
  assert.equal(closedGood(tech, me, 'iron'), false, 'железо идёт и в чугун');
  const steel = checkDeal(seen, [], me, 'steel', 1);
  assert.match(steel.ok ? '' : steel.reason, /нужна наука «.+»/);
  assert.equal(checkDeal(seen, [], me, 'coal', 1).ok, false);
  assert.equal(checkDeal(seen, [], me, 'iron', 1).ok, true);
  const stock = seen.state.modules[STOCK] as StockState;
  const rich = { ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [STOCK]: { ...stock, [me]: { ...stock[me]!, steel: 2 } } } } };
  assert.equal(checkDeal(rich, [], me, 'steel', -1).ok, true, 'имеющееся продать можно');
  assert.equal(checkDeal(rich, [], me, 'steel', 1).ok, false);
});
