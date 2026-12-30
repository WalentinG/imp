import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { atWar, missionOf } from '@imp/rules/modules/diplomacy';
import { POLITICS, minorsLeft, type PoliticsState } from '@imp/rules/modules/politics';
import { aidPlanOf, checkAid, cleared, countryOrder, countrySpending, diplomacy, joinGaps, ordered, struck, toggled, withAid } from '../src/countryOrders.ts';
import { greys } from '../src/countryColors.ts';
import { forcesSeen, many, tradeWith } from '../src/countryFacts.ts';
import { FLAGS, SIGNS } from '../src/countryParts.ts';
import { badgeOf, tiedWith, tiesOf, linkedWith, feelingOf, amongKnown } from '../src/countryTies.ts';
import { idleWhy, inOrder, toolsOf, verdictOf } from '../src/countryTools.ts';
import type { Scene } from '../src/countryParts.ts';
import { realmsOf } from '../src/tribes.ts';
import { check, seenOf } from '../src/draft.ts';
import { orderText } from '../src/orderWords.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { report } from '../src/turnReport.ts';
import { WORDS } from '../src/words.ts';
import { findWorld } from './world.ts';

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

test('Страны: союз, выход и пакт — приказы черновика; движок их принимает или называет причину', () => {
  const party = start();
  const { me } = party;
  const [minor] = minors(party);
  assert.deepEqual(countryOrder(me, 'ally', 'france'), { power: me, order: 'ally', to: 'france' });
  assert.deepEqual(countryOrder(me, 'pact', minor!), { power: me, order: 'pact', minor });
  assert.equal(reason(party, me, 'ally', 'france'), '');
  assert.equal(reason(party, me, 'leave', 'france'), 'союза нет');
  assert.equal(reason(party, me, 'pact', minor!), 'нет посольства');
  const seen = seenOf(party);
  assert.deepEqual((['ally', 'leave'] as const).map((order) => orderText(seen, countryOrder(me, order, 'france'))), ['союз: Франция', 'выйти из союза: Франция']);
  assert.equal(orderText(seen, countryOrder(me, 'pact', 'alba')), 'пакт: Шотландия');
});

test('Страны: казна убывает на представительства черновика и план помощи', () => {
  const party = start();
  const { me } = party;
  const [a, b] = minors(party) as [string, string];
  const seen = seenOf(party);
  assert.equal(countrySpending(seen, [], me), 0);
  assert.equal(countrySpending(seen, withAid(seen, [countryOrder(me, 'consulate', a), countryOrder(me, 'war', 'france')], me, b, 300), me), 800);
});

test('Страны: линии — войны и союзы по одному разу, война черновика отдельно; значок — что с игроком', () => {
  const party = start();
  const { me } = party;
  const [minor] = minors(party);
  const state = { ...diplomacy(seenOf(party)), wars: [['spain', 'france'], ['france', 'spain'], ['france', me]] as [string, string][], alliances: ['holland|' + me].map((key) => key.split('|').sort().join('|')), missions: { [me]: { [minor!]: 'embassy' as const } } };
  const ties = tiesOf(state, [countryOrder(me, 'war', 'sweden')], me);
  assert.deepEqual(ties.map((t) => t.kind), ['ally', 'war', 'war', 'plan']);
  assert.deepEqual(tiedWith(ties, 'france', 'war'), ['spain', me]);
  assert.deepEqual(['france', 'spain', 'holland', minor!, 'sweden'].map((id) => badgeOf(state, me, id)), ['war', null, 'ally', 'embassy', null]);
  assert.equal(badgeOf({ ...state, offers: [['france', me]] }, me, 'france'), 'peace');
});

test('Страны: отношения любой страны с любой, а не только с игроком; война черновика уже война', () => {
  const party = start();
  const { me } = party;
  const [minor] = minors(party);
  const state = { ...diplomacy(seenOf(party)), wars: [['spain', 'france']] as [string, string][], alliances: ['holland|sweden'], pacts: [['portugal', minor!]] as [string, string][] };
  const ties = tiesOf(state, [countryOrder(me, 'war', 'sweden')], me);
  assert.deepEqual([linkedWith(state, ties, 'france', 'war'), linkedWith(state, ties, 'sweden', 'war'), linkedWith(state, ties, 'sweden', 'ally'), linkedWith(state, ties, minor!, 'pact')], [['spain'], [me], ['holland'], ['portugal']]);
  const { powers } = party.game.state.settings;
  const feel = (a: string, b: string): string => feelingOf(state, ties, powers, a, b);
  assert.deepEqual([feel('france', 'france'), feel('spain', 'france'), feel('holland', 'sweden'), feel(me, 'sweden'), feel(minor!, minors(party)[1]!)], ['me', 'war', 'ally', 'war', 'even']);
  assert.deepEqual(amongKnown({ ...state, pacts: [['portugal', minor!], ['holland', 'cherokee']] }, [...powers, minor!]).pacts, [['portugal', minor!]]);
  const warm = { ...state, relations: { ...state.relations, portugal: { [minor!]: 60 } } };
  assert.deepEqual([feelingOf(warm, ties, powers, minor!, 'portugal'), feelingOf(warm, ties, powers, 'portugal', minor!)], ['friend', 'friend']);
});

test('Страны: в папке лежат ровно те картинки, что названы в коде', () => {
  const files = readdirSync(new URL('../art/countries/', import.meta.url)).map((file) => file.replace('.webp', ''));
  assert.deepEqual(files.sort(), [...SIGNS].sort());
});

test('Страны: у каждой страны мира свой флаг, у малых — разные серые краски', () => {
  const files = readdirSync(new URL('../art/flags/', import.meta.url)).map((file) => file.replace('.svg', ''));
  assert.deepEqual(files.sort(), [...FLAGS].sort());
  assert.deepEqual(Object.keys(WORDS.country).sort(), [...FLAGS].sort());
  const six = minors(start()).filter((id) => id in WORDS.country);
  const colors = [...greys(six).values()];
  assert.equal(new Set(colors).size, six.length);
  for (const color of colors) {
    const parts = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    assert.ok(Math.max(...parts) - Math.min(...parts) < 20, color);
  }
});

test('Страны: итог говорит о своих союзах, вызовах и пактах, о чужих молчит', () => {
  const party = start();
  const { me } = party;
  const said = (...events: GameEvent[]): string[] => report({ ...party, events }).lines.map((line) => line.text);
  const offer = { type: 'diplomacy/allianceOffered', data: { power: 'france', to: me } };
  assert.match(said(offer)[0]!, /^Франция предлагает союз/);
  assert.deepEqual(said(offer, { type: 'diplomacy/allied', data: { a: me, b: 'france' } }), ['Союз заключён: Франция']);
  assert.match(said({ type: 'diplomacy/called', data: { ally: me, victim: 'france', attacker: 'spain' } })[0]!, /^Франция зовёт на войну, напавший — Испания/);
  assert.deepEqual(said({ type: 'diplomacy/allianceEnded', data: { power: 'france', with: me, reason: 'leave' } }), ['Союз кончился: Франция — вышла другая сторона']);
  assert.deepEqual(said({ type: 'diplomacy/pact', data: { power: me, minor: 'alba' } }), ['Пакт заключён: Шотландия']);
  assert.deepEqual(said({ type: 'diplomacy/allied', data: { a: 'holland', b: 'spain' } }, { type: 'diplomacy/called', data: { ally: 'spain', victim: me, attacker: 'france' } }), []);
});

test('Ы23–Ы28: «заступиться» — приказ черновика; без просьбы движок отказывает', () => {
  const party = start();
  const { me } = party;
  const [minor] = minors(party);
  assert.deepEqual(countryOrder(me, 'defend', minor!), { power: me, order: 'defend', minor });
  assert.equal(reason(party, me, 'defend', minor!), 'страна не просит защиты');
  assert.equal(orderText(seenOf(party), countryOrder(me, 'defend', 'alba')), 'заступиться: Шотландия');
  const said = report({ ...party, events: [{ type: 'diplomacy/pleaded', data: { minor: 'alba', attacker: 'france' } }] }).lines.map((line) => line.text);
  assert.match(said[0]!, /^Шотландия просит защиты от: Франция/);
});

test('Ы29–Ы33: позвать державу в империю и согласиться — приказы черновика; без науки движок отказывает', () => {
  const party = start();
  const { me } = party;
  assert.deepEqual(countryOrder(me, 'absorb', 'france'), { power: me, order: 'absorb', to: 'france' });
  assert.deepEqual(countryOrder(me, 'yield', 'france'), { power: me, order: 'yield', to: 'france' });
  assert.equal(reason(party, me, 'absorb', 'france'), 'нужна наука');
  assert.equal(reason(party, me, 'yield', 'france'), 'у неё нет науки');
  const seen = seenOf(party);
  assert.deepEqual((['absorb', 'yield'] as const).map((order) => orderText(seen, countryOrder(me, order, 'france'))), ['позвать в империю: Франция', 'уйти в империю: Франция']);
  const said = report({ ...party, events: [{ type: 'diplomacy/unionOffered', data: { power: 'france', to: me } }] }).lines.map((line) => line.text);
  assert.match(said[0]!, /^Франция зовёт вас в империю/);
});

test('Страны: о стране видно только своё — торговля с нами за ход, полки и корабли на виду', () => {
  const party = start();
  const deal = (seller: string, buyer: string, count: number): GameEvent => ({ type: 'trade/deal', data: { seller, buyer, good: 'grain', count, price: 1 } });
  assert.deepEqual(tradeWith([deal('alba', party.me, 3), deal(party.me, 'alba', 2), deal('alba', 'france', 9)], party.me, 'alba'), { bought: 3, sold: 2 });
  assert.deepEqual([1, 3, 5, 11, 22].map((n) => many(n, ['полк', 'полка', 'полков'])), ['1 полк', '3 полка', '5 полков', '11 полков', '22 полка']);
  const seen = seenOf(party);
  assert.ok(forcesSeen({ seen }, party.me).ships > 0);
});

test('Отзыв автора: дело в руке, касание страны ставит приказ, повторное снимает; у страны один приказ', () => {
  const { me } = start();
  const war = struck([], me, 'war', 'france');
  assert.deepEqual(war, [{ power: me, order: 'war', to: 'france' }]);
  assert.deepEqual(struck(war, me, 'war', 'france'), []);
  assert.deepEqual(struck(struck(war, me, 'war', 'spain'), me, 'ally', 'france'), [{ power: me, order: 'war', to: 'spain' }, { power: me, order: 'ally', to: 'france' }]);
  // Знак на карте снимает приказ страны, а план помощи и чужие приказы не трогает.
  const aid = { power: me, order: 'aid', plan: { alba: 300 } };
  assert.deepEqual(cleared([...war, aid], me, 'france'), [aid]);
});

test('Отзыв автора: дело знает, каким странам подходит, и без повода не берётся', () => {
  const party = start();
  const { me } = party;
  const seen = seenOf(party);
  const realms = realmsOf(seen);
  const [alba, bern] = realms.minors as [string, string];
  const scene = (draft: Party['draft']): Scene => ({ seen, me, draft, state: diplomacy(seen), politics: seen.state.modules[POLITICS] as PoliticsState, ties: [], color: () => '', go() {}, set() {}, say() {} });
  const why = (tool: Parameters<typeof verdictOf>[2], id: string, draft: Party['draft'] = []): string => {
    const verdict = verdictOf(scene(draft), realms, tool, id);
    return verdict.ok ? '' : verdict.reason;
  };
  assert.deepEqual([why('war', 'france'), why('war', alba), why('war', me)], ['', '', 'Это ваша страна']);
  assert.deepEqual([why('consulate', 'france'), why('ally', alba)], ['Это дело — для малых стран', 'Это дело — для великих держав']);
  assert.match(why('join', 'france'), /^нужна наука/);
  assert.match(why('join', alba), /^нет посольства · отношения 0 из 100/);
  assert.equal(idleWhy(scene([]), realms, 'war'), null);
  assert.equal(idleWhy(scene([]), realms, 'peace'), 'Вы ни с кем не воюете');
  assert.deepEqual(toolsOf(scene([])), ['consulate', 'embassy', 'pact', 'join', 'ally', 'peace', 'war']);
  // Деньги уходят сразу: на что их уже не хватает, то не выйдет, а смена приказа их возвращает.
  const paid = realms.minors.slice(1).map((id) => countryOrder(me, 'consulate', id));
  assert.equal(why('consulate', alba, paid), 'Не хватает денег');
  assert.equal(why('consulate', bern, paid), '');
  assert.equal(inOrder(scene(paid), 'consulate', bern), true);
});
