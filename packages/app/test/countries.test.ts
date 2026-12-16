import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atWar, missionOf } from '@imp/rules/modules/diplomacy';
import { POLITICS, minorsLeft, type PoliticsState } from '@imp/rules/modules/politics';
import { aidPlanOf, checkAid, countryOrder, diplomacy, joinGaps, ordered, toggled, withAid } from '../src/countryOrders.ts';
import { check, seenOf } from '../src/draft.ts';
import { orderText } from '../src/orderWords.ts';
import { begin, endTurn, findWorld, type Party } from '../src/party.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
const minors = (party: Party): string[] => minorsLeft(party.game.state.settings, seenOf(party).state.modules[POLITICS] as PoliticsState);
const reason = (party: Party, ...order: Parameters<typeof countryOrder>): string => {
  const verdict = check(seenOf(party), countryOrder(...order));
  return verdict.ok ? '' : verdict.reason;
};

test('Часть 8: кнопка ставит приказ стране и снимает его', () => {
  const { me } = start();
  const draft = toggled(toggled([], me, 'war', 'france'), me, 'consulate', 'alba');
  assert.deepEqual(draft, [{ power: me, order: 'war', to: 'france' }, { power: me, order: 'consulate', minor: 'alba' }]);
  assert.equal(ordered(draft, me, 'war', 'france'), true);
  assert.deepEqual(toggled(draft, me, 'war', 'france'), [{ power: me, order: 'consulate', minor: 'alba' }]);
});

test('Часть 8: открыто консульство, объявлена война, заключён мир', () => {
  let party = start();
  const { me } = party;
  const [friend, foe] = minors(party) as [string, string];
  party = endTurn({ ...party, draft: [countryOrder(me, 'consulate', friend), countryOrder(me, 'war', foe), countryOrder(me, 'war', 'france')] });
  const state = diplomacy(seenOf(party));
  assert.equal(missionOf(state, me, friend), 'consulate');
  assert.equal(atWar(state, me, foe) && atWar(state, me, 'france'), true);
  assert.equal(reason(party, me, 'war', foe), 'война уже идёт');
  assert.equal(reason(party, me, 'consulate', foe), 'идёт война');
  assert.equal(reason(party, me, 'consulate', friend), 'представительство уже есть');
  assert.equal(reason(party, me, 'peace', friend), 'войны нет');

  party = endTurn({ ...party, draft: [countryOrder(me, 'peace', foe), countryOrder(me, 'peace', 'france')] });
  // С державой мир наступает, когда согласны обе: Франция своего мира просит сама.
  for (let turn = 0; turn < 5 && atWar(diplomacy(seenOf(party)), me, 'france'); turn++) party = endTurn({ ...party, draft: [countryOrder(me, 'peace', 'france')] });
  assert.equal(atWar(diplomacy(seenOf(party)), me, foe), false);
  assert.equal(atWar(diplomacy(seenOf(party)), me, 'france'), false);
});

test('Часть 8: для присоединения видно всё, чего не хватает', () => {
  const party = start();
  const [minor] = minors(party);
  const gaps = joinGaps(seenOf(party), party.me, minor!);
  assert.equal(gaps[0], 'нет посольства');
  assert.equal(gaps[1], 'отношения 0 из 100');
  assert.match(gaps[2]!, /отношения не хуже у: france/);
  assert.equal(reason(party, party.me, 'join', minor!), 'нет посольства');
  assert.equal(reason(party, party.me, 'embassy', minor!), 'нет консульства');
});

test('Часть 8: помощь — план целиком; отказ называет причину', () => {
  const party = start();
  const [minor] = minors(party);
  const seen = seenOf(party);
  const verdict = checkAid(seen, [], party.me, minor!, 100);
  assert.ok(!verdict.ok && verdict.reason === 'нет посольства');
  const draft = withAid(seen, [], party.me, minor!, 300);
  assert.deepEqual(draft, [{ power: party.me, order: 'aid', plan: { [minor!]: 300 } }]);
  assert.deepEqual(aidPlanOf(seen, draft, party.me), { [minor!]: 300 });
  assert.deepEqual(withAid(seen, draft, party.me, minor!, 0), []);
});

test('Часть 8: приказы стран названы по-русски для итога хода', () => {
  const party = start();
  const seen = seenOf(party);
  assert.equal(orderText(seen, countryOrder(party.me, 'consulate', 'alba')), 'консульство: Шотландия');
  assert.equal(orderText(seen, countryOrder(party.me, 'war', 'france')), 'объявить войну: Франция');
  assert.equal(orderText(seen, countryOrder(party.me, 'peace', 'france')), 'мир: Франция');
  assert.equal(orderText(seen, countryOrder(party.me, 'join', 'alba')), 'присоединить: Шотландия');
});
