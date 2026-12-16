import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Deal } from '@imp/rules/modules/trade';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn, findWorld, type Party } from '../src/party.ts';
import { checkResearch, mostOf, openTechs, researchPlanOf, science, startOf, withResearch } from '../src/researchOrders.ts';
import { gives } from '../src/techText.ts';
import { moreLot, trade, tradePlanOf, withLot } from '../src/tradeOrders.ts';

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
  const reason = (draft: Party['draft'], side: 'bids' | 'offers', good: string): string => {
    const verdict = moreLot(seen, draft, party.me, side, good);
    return verdict.ok ? '' : verdict.reason;
  };
  assert.match(reason([], 'offers', 'coal'), /на складе нет столько coal/);
  const three = ['coal', 'iron', 'wool'].reduce((draft, good) => withLot(seen, draft, party.me, 'bids', good, 1), [] as Party['draft']);
  assert.match(reason(three, 'bids', 'tin'), /заявок больше 3/);
  assert.match(reason(withLot(seen, [], party.me, 'bids', 'paper', 1), 'offers', 'paper'), /нельзя и покупать, и продавать/);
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
  assert.ok(!verdict.ok && /больше пятой части цены/.test(verdict.reason));
  const draft = withResearch(seen, [], party.me, tech!, 0);
  assert.deepEqual(draft, [{ power: party.me, order: 'research', plan: { [tech!]: 0 } }]);
  assert.deepEqual(withResearch(seen, draft, party.me, tech!, null), []);
});
