// Купец и купленная земля: правила Й20–Й24 свода «Новый Свет», по одному тесту на правило, и потеря покупок (конец раздела 5).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UNIT_COST, landPrice, type Ore } from '../src/content/index.ts';
import { loadGame, resolveTurn, saveGame, seenBy, type Game, type Order } from '../src/index.ts';
import { BUILDER, at, civ, cmd, onTurn, patch, pol, shelf, stocked, turn, unit } from './helpers.ts';
import { dip, said } from './lands.ts';
import { why } from './fleets.ts';
import { charted, embassies, stand, tribes } from './tribes.ts';

const RICH = { stock: { start: { lumber: 60, castIron: 60, paper: 20, grain: 100, money: 20_000 } }, technology: { known: ['merchantCompanies'] } };
const [MERCHANT, RIVAL] = ['portugal-merchant-1', 'spain-merchant-1'];
const hire: Order = { power: 'portugal', order: 'hire', kind: 'merchant' };
const spanish = (order: Order): Order => ({ ...order, power: 'spain' });
/** У обеих держав посольства у ацтеков и в Альбе, купец Португалии стоит на клетке. */
const office = (x: number, y: number, modules: Record<string, unknown> = RICH): Game =>
  stand(embassies(embassies(charted(tribes(modules)), 'portugal', 'aztec', 'alba'), 'spain', 'aztec', 'alba'), { [MERCHANT]: [x, y] });
/** Португалия разведала клетку: там `ore` или пусто. */
const surveyed = (game: Game, x: number, y: number, ore: Ore | null, power = 'portugal'): Game =>
  patch(game, 'civilians', { ...civ(game), deposits: ore ? { ...civ(game).deposits, [at(game, x, y)]: ore } : civ(game).deposits, surveys: { ...civ(game).surveys, [power]: { ...civ(game).surveys[power], [at(game, x, y)]: ore } } });

test('Й20: купца нанимают после «торговых компаний» по общей цене; ходит он, как строитель', () => {
  const start = charted(tribes({ stock: RICH.stock }));
  assert.equal(why(start, hire), 'нужна наука');
  const game = charted(tribes(RICH));
  const hired = turn(game, [hire]);
  assert.equal(unit(hired, MERCHANT)!.kind, 'merchant');
  assert.deepEqual([shelf(game).money - shelf(hired).money, shelf(game).paper - shelf(hired).paper], [UNIT_COST.money, UNIT_COST.paper]);
  assert.equal(why(hired, cmd('move', MERCHANT, 4, 4)), 'нет посольства');
  assert.equal(why(embassies(hired, 'portugal', 'aztec'), cmd('move', MERCHANT, 4, 4)), 'принят');
});

test('Й21: купец покупает клетку, на которой стоит, за один ход; деньги уходят в фазе 0', () => {
  const game = office(1, 3);
  const { game: next, events } = resolveTurn(game, [cmd('buy', MERCHANT)]);
  assert.deepEqual(civ(next).lots, { [at(game, 1, 3)]: 'portugal' });
  assert.deepEqual(said(events, 'civilians/bought'), [{ power: 'portugal', cell: at(game, 1, 3), price: 500 }]);
  assert.equal(shelf(game).money - shelf(next).money, 500);
  assert.equal(said(events, 'stock/spent').filter((c) => c.cost.money === 500).length, 1);
  assert.equal(pol(next).owners[6], 'aztec'); // земля по-прежнему племени
  // Купленную клетку поднимает строитель державы (Й26).
  const spices = turn(office(8, 1), [cmd('buy', MERCHANT)]);
  const work = stand(spices, { [MERCHANT]: [4, 4], [BUILDER]: [8, 1] });
  assert.equal(civ(turn(turn(work, [cmd('improve', BUILDER)]))).levels[at(game, 8, 1)], 1);
  // Отказы: другой отряд, нет посольства, нет денег.
  assert.equal(why(stand(game, { [BUILDER]: [1, 3] }), cmd('buy', BUILDER)), 'это делает купец');
  assert.equal(why(patch(game, 'diplomacy', { ...dip(game), missions: { portugal: {}, spain: {} } }), cmd('buy', MERCHANT)), 'нет посольства');
  assert.equal(why(stocked(game, { portugal: { money: 499 } }), cmd('buy', MERCHANT)), 'не хватает денег');
});

test('Й22: продаётся сырьё и богатство, кроме еды и лошадей; руда — после своей разведки; купленное — нет', () => {
  const sale = (x: number, y: number, change = (g: Game): Game => g): string => why(change(office(x, y)), cmd('buy', MERCHANT));
  assert.deepEqual([sale(1, 3), sale(1, 1), sale(8, 1), sale(13, 11)], Array(4).fill('принят')); // тростник, меха, пряности, шерсть Альбы
  assert.deepEqual([sale(4, 4), sale(12, 8), sale(13, 8)], Array(3).fill('эту землю не продают')); // равнина, пастбище и пашня Альбы
  assert.equal(landPrice('horses'), null);
  assert.equal(sale(6, 3), 'руда не разведана');
  assert.equal(sale(6, 3, (g) => surveyed(g, 6, 3, 'silver', 'spain')), 'руда не разведана'); // разведал другой
  assert.equal(sale(6, 3, (g) => surveyed(g, 6, 3, null)), 'эту землю не продают');
  assert.equal(sale(6, 3, (g) => surveyed(g, 6, 3, 'silver')), 'принят');
  assert.equal(sale(4, 8), 'эту землю не продают'); // своя земля
  for (const owner of ['portugal', 'spain']) assert.equal(sale(1, 3, (g) => patch(g, 'civilians', { ...civ(g), lots: { [at(g, 1, 3)]: owner } })), 'земля уже куплена');
});

test('Й23: цена клетки — пять единиц того, что она даёт; уровень на неё не влияет', () => {
  const goods = ['cotton', 'furs', 'timber', 'iron', 'tin', 'wool', 'spices', 'silver', 'gold', 'gems', 'diamonds'] as const;
  assert.deepEqual(goods.map(landPrice), [500, 500, 500, 500, 500, 500, 250, 500, 1000, 1500, 2000]);
  assert.deepEqual((['grain', 'meat', 'fish', 'horses'] as const).map(landPrice), [null, null, null, null]);
  const paid = (game: Game): number => said(resolveTurn(game, [cmd('buy', MERCHANT)]).events, 'civilians/bought')[0].price;
  const spices = office(8, 1);
  assert.equal(paid(spices), 250);
  assert.equal(paid(patch(spices, 'civilians', { ...civ(spices), levels: { ...civ(spices).levels, [at(spices, 8, 1)]: 3 } })), 250);
  assert.equal(paid(surveyed(office(7, 3), 7, 3, 'diamonds')), 2000);
});

test('Й24: клетку в один ход купили двое — достаётся тому, кто раньше по Б3; с другого денег не берут', () => {
  const game = stand(office(1, 3), { [RIVAL]: [1, 3] });
  const orders = [cmd('buy', MERCHANT), spanish(cmd('buy', RIVAL))];
  for (const [n, winner, loser] of [[2, 'spain', 'portugal'], [4, 'portugal', 'spain']] as const)
    for (const list of [orders, [...orders].reverse()]) {
      const result = resolveTurn(onTurn(game, n), list);
      assert.deepEqual(civ(result.game).lots, { [at(game, 1, 3)]: winner });
      assert.deepEqual([shelf(result.game, winner).money, shelf(result.game, loser).money], [19_500, 20_000]);
      assert.deepEqual(said(result.events, 'civilians/orderDropped').map((d) => [d.order.power, d.reason]), [[loser, 'землю купила другая держава']]);
    }
});

test('Покупка пропадает, когда область сменила хозяина, а постройки остаются; у прежней страны держится', () => {
  const base = office(1, 3);
  const [field, wood] = [at(base, 1, 3), at(base, 13, 11)]; // ацтеки и Альба
  const game = patch(base, 'civilians', { ...civ(base), lots: { [field]: 'portugal', [wood]: 'spain' }, levels: { ...civ(base).levels, [wood]: 2 } });
  assert.deepEqual(civ(turn(turn(game))).lots, civ(game).lots);
  const owned = (owner: string | null): ReturnType<typeof resolveTurn> => {
    const { 5: _, ...owners } = pol(game).owners;
    return resolveTurn(patch(game, 'politics', { ...pol(game), owners: owner ? { ...owners, 5: owner } : owners }), []);
  };
  for (const owner of ['portugal', null]) {
    const { game: next, events } = owned(owner);
    assert.deepEqual(civ(next).lots, { [field]: 'portugal' });
    assert.deepEqual(said(events, 'civilians/lotLost'), [{ power: 'spain', cell: wood }]);
    assert.equal(civ(next).levels[wood], 2);
  }
  // Область досталась самому покупателю — земля и так его, терять нечего.
  const own = owned('spain');
  assert.deepEqual([civ(own.game).lots, said(own.events, 'civilians/lotLost')], [{ [field]: 'portugal' }, []]);
  // Страна присоединилась мирно — то же самое в тот же ход.
  const ready = patch(game, 'diplomacy', { ...dip(game), relations: { ...dip(game).relations, portugal: { ...dip(game).relations.portugal, alba: 100 } } });
  assert.deepEqual(said(resolveTurn(ready, [{ power: 'portugal', order: 'join', minor: 'alba' }]).events, 'civilians/lotLost'), [{ power: 'spain', cell: wood }]);
  // Покупки видны всем, но не на закрытой земле; через сохранение не меняются.
  const blind = patch(game, 'civilians', { ...civ(game), seen: { portugal: civ(game).seen.portugal, spain: [] } });
  assert.deepEqual([civ(seenBy(blind, 'portugal')).lots, civ(seenBy(blind, 'spain')).lots], [civ(game).lots, { [wood]: 'spain' }]);
  assert.equal(saveGame(loadGame(saveGame(game))), saveGame(game));
});
