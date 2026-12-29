// Колонии: правила Й37–Й42 свода «Новый Свет» и `colonies` в контракте board.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyChanges, boardChanges, resolveTurn, seenBy, viewFor, type Game, type Order } from '../src/index.ts';
import { hiddenFrom } from '../src/modules/civilians/api.ts';
import { provincesHeld } from '../src/modules/politics/api.ts';
import { why } from './fleets.ts';
import { go } from './front.ts';
import { BUILDER, ENGINEER, EXPLORER, arm, at, built, civ, cmd, deal, onTurn, patch, pol, shelf, stocked, unit } from './helpers.ts';
import { aid, dip, foe, said, standings, step, ties, to, warring } from './lands.ts';
import { charted, embassies, stand, tribes } from './tribes.ts';

const [P, S] = ['portugal', 'spain'];
const GOODS = { grain: 500, money: 20_000, cloth: 10, paper: 50, lumber: 50, castIron: 50 };
const modules = { trade: { minors: [{ id: 'aztec', buys: { cloth: 2 } }, { id: 'alba' }] }, technology: { known: ['diplomaticExpertise', 'merchantCompanies'] } };
const join = to('aztec', 'join');

/** Ацтеки готовы стать колонией Португалии; у Испании там посольство, пакт и отношения 60. */
function ready(): Game {
  const game = embassies(embassies(charted(stocked(tribes(modules), { [P]: GOODS, [S]: GOODS })), P, 'aztec', 'tupi'), S, 'aztec');
  const tied = ties(game, { relations: { [P]: { alba: 30, aztec: 100, tupi: 30 }, [S]: { alba: 30, aztec: 60, tupi: 30 } }, aid: { [P]: { aztec: 100 }, [S]: { aztec: 100 } } });
  return patch(tied, 'diplomacy', { ...dip(tied), pacts: [[P, 'aztec'], [S, 'aztec']] });
}
const founded = step(ready(), [join]);
const colony = founded.game;

test('Й37: согласившееся племя становится колонией: области остаются за ним, хозяин — держава; штрафов за это нет (Й19)', () => {
  const { events } = founded;
  assert.deepEqual([said(events, 'politics/colonized'), said(events, 'politics/annexed')], [[{ power: P, tribe: 'aztec' }], []]);
  assert.deepEqual([pol(colony).owners, pol(colony).capitals, pol(colony).colonies], [pol(ready()).owners, pol(ready()).capitals, { aztec: P }]);
  const friends = step(standings(ready(), { 'portugal|spain': 20 }), [join]).game;
  assert.deepEqual([dip(friends).relations[P], dip(friends).standing['portugal|spain']], [{ alba: 30, tupi: 30 }, 20]);
  assert.equal(provincesHeld(colony.state.settings, pol(colony), P), 2);
  // Малая страна Старого Света по-прежнему присоединяется целиком.
  const alba = ties(embassies(ready(), P, 'alba'), { relations: { [P]: { alba: 100 }, [S]: {} } });
  assert.deepEqual([pol(step(alba, [to('alba', 'join')]).game).owners[5], pol(step(alba, [to('alba', 'join')]).game).colonies], [P, {}]);
});

test('Й38: колония торгует, как племя, а хозяин на торгах первый, и покупая, и продавая; остальные — по Б3', () => {
  const field = built(colony, { levels: [[2, 4, 1], [1, 2, 0], [1, 3, 0]], roads: [[4, 4, 3, 4]] });
  const orders = [P, S].map((p) => deal(p, { sugarCane: 1 }, { cloth: 2 }));
  // Очередь Б3 каждый ход своя, а сделки всегда у хозяина.
  for (const turn of [2, 3, 4, 5]) {
    const deals = said(step(onTurn(field, turn), orders).events, 'trade/deal').filter((d) => [d.seller, d.buyer].includes('aztec'));
    assert.deepEqual(deals.filter((d) => d.good === 'cloth').map((d) => d.seller), [P]);
    assert.equal(deals.find((d) => d.good === 'sugarCane')!.buyer, P);
  }
  // Хозяину не нужно — покупают другие.
  assert.deepEqual(said(step(field, [orders[1]!]).events, 'trade/deal').map((d) => [d.seller, d.buyer, d.good]), [[S, 'aztec', 'cloth'], ['aztec', S, 'sugarCane']]);
});

test('Й38: с державой, которая воюет с хозяином, колония не торгует, свободное племя торгует', () => {
  const field = built(colony, { levels: [[2, 4, 1], [1, 2, 0], [1, 3, 0]], roads: [[4, 4, 3, 4]] });
  const order = deal(S, { sugarCane: 1 }, { cloth: 2 });
  const sides = (game: Game): string[][] => said(step(game, [order]).events, 'trade/deal').map((d) => [d.seller, d.buyer]);
  assert.deepEqual(sides(field), [[S, 'aztec'], ['aztec', S]]);
  assert.deepEqual(sides(warring(field, [S, P])), []);
  // Племя без хозяина чужие войны не касаются.
  const free = built(ready(), { levels: [[2, 4, 1], [1, 2, 0], [1, 3, 0]], roads: [[4, 4, 3, 4]] });
  assert.deepEqual(sides(warring(free, [S, P])), [[S, 'aztec'], ['aztec', S]]);
});

test('Й39: землю в колонии хозяин покупает купцом; доля прибыли 100%', () => {
  const MERCHANT = 'portugal-merchant-1';
  const game = stand(built(colony, { levels: [[2, 4, 1], [1, 2, 0], [1, 3, 0]], roads: [[4, 4, 3, 4]] }), { [MERCHANT]: [2, 4] });
  const { game: next, events } = step(game, [cmd('buy', MERCHANT)]);
  assert.deepEqual(said(events, 'civilians/bought'), [{ power: P, cell: at(game, 2, 4), price: 500 }]);
  assert.equal(shelf(next).money, shelf(step(game).game).money - 500);
  const sold = step(next, [deal(S, { sugarCane: 1 })]);
  const [{ count, price }] = said(sold.events, 'trade/deal');
  assert.deepEqual(said(sold.events, 'trade/profit'), [{ power: P, country: 'aztec', money: count * price }]);
  // Не купленную клетку строитель не поднимает и в колонии (Й26).
  assert.equal(why(stand(next, { [BUILDER]: [3, 4] }), cmd('improve', BUILDER)), 'земля не куплена');
  assert.equal(why(stand(next, { [BUILDER]: [2, 4] }), cmd('improve', BUILDER)), 'нужна наука');
});

test('Й40: представительства, отношения и пакты всех держав с колонией кончаются, новых не открыть', () => {
  const { relations, missions, aid: plans, pacts } = dip(colony);
  assert.deepEqual([relations, missions, plans, pacts], [{ [P]: { alba: 30, tupi: 30 }, [S]: { alba: 30, tupi: 30 } }, { [P]: { tupi: 'embassy' }, [S]: {} }, { [P]: {}, [S]: {} }, []]);
  for (const power of [P, S]) {
    const orders: Order[] = [to('aztec', 'consulate', power), to('aztec', 'embassy', power), aid({ aztec: 300 }, power), to('aztec', 'join', power), { power, order: 'pact', minor: 'aztec' }];
    assert.deepEqual(orders.map((o) => why(colony, o)), orders.map(() => 'это колония'));
    assert.equal(why(colony, foe('aztec', 'war', power)), 'с племенем войны не объявляют');
  }
  // Сделка с колонией отношений не даёт.
  assert.deepEqual(dip(step(colony, [deal(P, {}, { cloth: 1 })]).game).relations, relations);
  // Отряды чужих держав уходят домой, хозяина — ходят без посольства (Й25, Й10).
  const crowd = stand(ready(), { 'spain-engineer-1': [4, 4], 'spain-explorer-1': [3, 3], [ENGINEER]: [4, 3] });
  const { events, game } = step(crowd, [join]);
  assert.deepEqual(said(events, 'civilians/returned').map((r) => r.unit), ['spain-engineer-1', 'spain-explorer-1']);
  assert.equal(unit(game, ENGINEER)!.cell, at(game, 4, 3));
  assert.deepEqual([why(game, cmd('move', BUILDER, 4, 4)), why(game, cmd('road', ENGINEER, 4, 4)), why(game, { ...cmd('move', 'spain-explorer-1', 3, 3), power: S })], ['принят', 'принят', 'чужая клетка']);
});

test('Й41: хозяину переходят шесть полков племени, прочие расходятся; его полки ходят в колонию и стоят там', () => {
  assert.deepEqual(said(founded.events, 'army/joined').map((j) => [j.power, j.minor, j.regiments.length]), [[P, 'aztec', 6]]);
  assert.equal(arm(colony).some((r) => r.owner === 'aztec'), false);
  assert.deepEqual(arm(colony).filter((r) => r.owner === P).map((r) => r.province), [6, 6, 6, 6, 7, 7]);
  const [inland] = arm(colony).filter((r) => r.province === 7).map((r) => r.id);
  const order = (province: number, power = P): Order => ({ ...go(province, inland!), power });
  const home = step(colony, [order(1)]).game;
  assert.equal(arm(home).find((r) => r.id === inland)!.province, 1);
  assert.equal(arm(step(home, [order(7)]).game).find((r) => r.id === inland)!.province, 7);
  assert.deepEqual([why(home, order(8)), why(colony, { ...order(7), order: 'attack', regiments: [arm(colony).find((r) => r.province === 6)!.id] })], ['область не своя', 'область своя']);
  // Едят они, как все полки державы.
  assert.equal(said(step(colony).events, 'army/fed').find((f) => f.power === P).hungry, 0);
});

test('Й42: чужие покупки в колонии пропадают, постройки остаются, свои покупки целы', () => {
  const game = ready();
  const [mine, theirs] = [at(game, 2, 4), at(game, 1, 2)];
  const linked = built(game, { levels: [[2, 4, 1], [1, 2, 1]], roads: [[4, 4, 3, 4]] });
  const lots = patch(linked, 'civilians', { ...civ(linked), lots: { [mine]: P, [theirs]: S } });
  const { game: next, events } = step(lots, [join, deal(P, { sugarCane: 5 })]);
  assert.deepEqual([civ(next).lots, said(events, 'civilians/lotLost')], [{ [mine]: P }, [{ power: S, cell: theirs }]]);
  assert.equal(civ(next).levels[theirs], 1);
  // Прибыль этого хода — уже только у хозяина.
  assert.deepEqual(said(events, 'trade/profit').map((p) => p.power), [P]);
  assert.deepEqual(civ(step(next).game).lots, { [mine]: P });
});

test('Й50: колония открывается целиком всем державам', () => {
  const game = ready();
  const blind = patch(game, 'civilians', { ...civ(game), seen: { [P]: [at(game, 4, 4)], [S]: [] } });
  const closed = (g: Game, power: string): number => [6, 7].flatMap((p) => g.board.provinces.get(p)!.cells).filter((c) => hiddenFrom(g.board, g.state.settings, civ(g), power).has(c)).length;
  const next = step(blind, [join]).game;
  assert.deepEqual([closed(blind, P) > 0, closed(blind, S) > 0, closed(next, P), closed(next, S)], [true, true, 0, 0]);
});

test('board 6: colonies — племя и хозяин, видно тому, кто открыл хоть клетку; операция colony ставит и снимает', () => {
  assert.deepEqual([viewFor(ready(), S).colonies, viewFor(colony, S).colonies], [{}, { aztec: P }]);
  const blind = patch(colony, 'civilians', { ...civ(colony), seen: { [P]: civ(colony).seen[P], [S]: [] } });
  assert.deepEqual([viewFor(blind, S).colonies, pol(seenBy(blind, S)).colonies, pol(seenBy(blind, P)).colonies], [{}, {}, { aztec: P }]);
  const [before, after] = [viewFor(ready(), P), viewFor(colony, P)];
  for (const [from, till, owner] of [[before, after, P], [after, before, null]] as const) {
    const changes = boardChanges(from, till);
    assert.deepEqual(changes.filter((c) => c.op === 'colony'), [{ op: 'colony', tribe: 'aztec', owner }]);
    assert.deepEqual(applyChanges(from, changes), till);
  }
  assert.deepEqual(resolveTurn(colony, []).events.filter((e) => e.type === 'politics/colonized'), []);
  assert.equal(why(stand(colony, { [EXPLORER]: [4, 4] }), cmd('move', EXPLORER, 3, 3)), 'принят');
});
