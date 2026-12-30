// Дипломатия с племенами и отряды за границей: правила Й14, Й25–Й28 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, type Game, type Order } from '../src/index.ts';
import { hasRail, hasRoad } from '../src/modules/civilians/api.ts';
import { BUILDER, ENGINEER, RAILMAN, at, civ, cmd, onTurn, patch, pol, shelf, turn, unit } from './helpers.ts';
import { aid, dip, foe, said, to } from './lands.ts';
import { why } from './fleets.ts';
import { charted, embassies, stand, tribes } from './tribes.ts';

const RICH = { stock: { start: { lumber: 60, castIron: 60, bronze: 20, steel: 20, paper: 20, grain: 100, money: 20_000 } }, technology: { known: ['diplomaticExpertise'] } };
const open = (): Game => charted(tribes(RICH));
/** Португалия с посольствами у ацтеков и в Альбе. */
const welcome = (game = open()): Game => embassies(game, 'portugal', 'aztec', 'alba');
const spanish = (order: Order): Order => ({ ...order, power: 'spain' });
const [SPANISH_ENGINEER, SPANISH_RAILMAN] = ['spain-engineer-1', 'spain-railBuilder-1'];

test('Й14: пока столица племени не открыта, отказ на всё; открыта — дипломатия прежняя', () => {
  const orders = [to('aztec', 'consulate'), to('aztec', 'embassy'), aid({ aztec: 300 }), to('aztec', 'join'), { power: 'portugal', order: 'pact', minor: 'aztec' }];
  const blind = tribes(RICH);
  assert.deepEqual(orders.map((o) => why(blind, o)), orders.map(() => 'столица племени не открыта'));
  assert.equal(why(blind, to('alba', 'consulate')), 'принят');
  // Открыто всё, кроме столицы, — всё равно нельзя; одна столица — можно.
  const capital = at(blind, 4, 4);
  const seeing = (cells: number[]): Game => patch(blind, 'civilians', { ...civ(blind), seen: { ...civ(blind).seen, portugal: cells } });
  assert.equal(why(seeing(civ(charted(blind)).seen.portugal!.filter((c) => c !== capital)), orders[0]!), 'столица племени не открыта');
  let game = seeing([capital]);
  game = turn(game, [to('aztec', 'consulate')]);
  game = turn(game, [to('aztec', 'embassy')]);
  game = turn(game, [aid({ aztec: 3000 }), { power: 'portugal', order: 'pact', minor: 'aztec' }]);
  assert.deepEqual([dip(game).missions.portugal, dip(game).relations.portugal!.aztec, dip(game).pacts], [{ aztec: 'embassy' }, 17, [['portugal', 'aztec']]]);
  assert.equal(why(game, spanish(to('aztec', 'consulate'))), 'столица племени не открыта');
});

test('Й25: строитель, инженер и путеец входят в малую страну и племя, где у державы посольство', () => {
  const crew = { [BUILDER]: [1, 8], [ENGINEER]: [2, 8], [RAILMAN]: [3, 8] } as Record<string, [number, number]>;
  const game = stand(open(), crew);
  const go = (g: Game, x: number, y: number) => [BUILDER, ENGINEER, RAILMAN].map((id) => why(g, cmd('move', id, x, y)));
  assert.deepEqual([go(game, 4, 4), go(game, 13, 10)].flat(), Array(6).fill('нет посольства'));
  const office = embassies(patch(game, 'diplomacy', { ...dip(game), missions: { portugal: { tupi: 'consulate' }, spain: {} } }), 'portugal', 'aztec', 'alba');
  assert.deepEqual([go(office, 4, 4), go(office, 13, 10)].flat(), Array(6).fill('принят'));
  assert.deepEqual(go(office, 12, 3), Array(3).fill('нет посольства')); // консульства мало
  assert.deepEqual(go(office, 7, 8), Array(3).fill('чужая клетка')); // Испания
  // В ничьей области посольства нет, в закрытую не пускают и с ним.
  const { 5: _, ...owners } = pol(office).owners;
  assert.deepEqual(go(patch(office, 'politics', { ...pol(office), owners }), 13, 10), Array(3).fill('чужая клетка'));
  assert.deepEqual(go(patch(office, 'civilians', { ...civ(office), seen: { portugal: [], spain: [] } }), 4, 4), Array(3).fill('земля не открыта'));
  assert.equal(unit(turn(turn(office, [cmd('move', BUILDER, 4, 4)])), BUILDER)!.cell, at(office, 4, 4));
});

test('Й26: дороги, рельсы и порты строят на любой клетке этой страны за материалы державы; строителю нужна купленная клетка', () => {
  const game = stand(welcome(), { [ENGINEER]: [4, 4], [BUILDER]: [3, 4], [RAILMAN]: [2, 4] });
  assert.equal(why(game, cmd('improve', BUILDER)), 'земля не куплена');
  // Дорога, потом по ней рельсы; материалы — со склада Португалии. За морем чугун не нужен (Й57).
  const road = turn(game, [cmd('road', ENGINEER, 5, 4)]);
  assert.ok(hasRoad(civ(road), at(game, 5, 4), at(game, 4, 4)));
  assert.deepEqual([shelf(road).lumber, shelf(road).castIron, shelf(road, 'spain').lumber], [58, 60, 60]);
  const railed = turn(patch(stand(road, { [RAILMAN]: [4, 4], [ENGINEER]: [1, 3] }), 'technology', { ...(road.state.modules.technology as object), portugal: { known: ['earlySteamEngine'], plan: {}, saved: {} } }), [cmd('rail', RAILMAN, 5, 4), cmd('port', ENGINEER)]);
  assert.ok(hasRail(civ(railed), at(game, 5, 4), at(game, 4, 4)));
  assert.equal(unit(railed, RAILMAN)!.cell, at(game, 5, 4)); // Ж5: идёт вперёд и за границей
  assert.ok(civ(turn(railed)).ports.includes(at(game, 1, 3)));
  // Й12: форта у племени нет и поставить его нельзя, пока земля племени; в своей колонии и на своей земле — можно, в чужой колонии — нет.
  assert.equal(why(game, cmd('fort', ENGINEER)), 'у племён фортов не строят');
  assert.equal(why(patch(game, 'politics', { ...pol(game), colonies: { aztec: 'portugal' } }), cmd('fort', ENGINEER)), 'принят');
  assert.notEqual(why(patch(game, 'politics', { ...pol(game), colonies: { aztec: 'spain' } }), cmd('fort', ENGINEER)), 'принят');
  assert.equal(why(patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 6: 'portugal' } }), cmd('fort', ENGINEER)), 'принят');
  // За границу страны участок не выходит: в другую область той же страны — можно.
  assert.equal(why(stand(game, { [ENGINEER]: [4, 3] }), cmd('road', ENGINEER, 4, 2)), 'принят');
  const split = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 7: 'alba' } });
  assert.equal(why(stand(split, { [ENGINEER]: [4, 3] }), cmd('road', ENGINEER, 4, 2)), 'чужая клетка');
  assert.equal(why(game, cmd('town', BUILDER)), 'чужая клетка'); // города чужих стран не улучшают
});

test('Й27: стройка на клетке или участке идёт одна — кто начал раньше; в один ход — кто раньше по Б3', () => {
  const both = (x: number, y: number): Game => stand(embassies(welcome(), 'spain', 'aztec'), { [ENGINEER]: [x, y], [SPANISH_ENGINEER]: [x, y], [SPANISH_RAILMAN]: [4, 3] });
  const game = both(1, 3);
  const started = turn(game, [cmd('port', ENGINEER)]); // два хода
  assert.equal(why(started, spanish(cmd('port', SPANISH_ENGINEER))), 'здесь уже строят');
  assert.equal(why(started, spanish(cmd('road', SPANISH_ENGINEER, 1, 2))), 'принят'); // дорога клетку не занимает (Г2)
  // Участок занят и с другого конца: холмы строятся два хода.
  const hill = stand(game, { [ENGINEER]: [4, 1], [SPANISH_ENGINEER]: [5, 1] });
  assert.ok(game.board.cells[at(game, 4, 1)]!.neighbors.includes(at(game, 5, 1)));
  assert.equal(why(turn(hill, [cmd('road', ENGINEER, 5, 1)]), spanish(cmd('road', SPANISH_ENGINEER, 4, 1))), 'здесь уже строят');
  // Начали в один ход: порядок приказов не важен, важна очередь Б3; проигравший не платит.
  const orders = [cmd('port', ENGINEER), spanish(cmd('port', SPANISH_ENGINEER))];
  for (const [n, winner, loser] of [[2, 'spain', 'portugal'], [4, 'portugal', 'spain']] as const)
    for (const list of [orders, [...orders].reverse()]) {
      const result = resolveTurn(onTurn(game, n), list);
      assert.deepEqual(civ(result.game).works.map((w) => w.power), [winner]);
      assert.deepEqual(said(result.events, 'civilians/orderDropped').map((d) => [d.order.power, d.reason]), [[loser, 'здесь уже строят']]);
      assert.deepEqual([shelf(result.game, winner).lumber, shelf(result.game, loser).lumber], [50, 60]);
    }
});

test('Й28: посольства больше нет — отряды возвращаются домой, стройка брошена; область захватил враг — гибнут', () => {
  const game = stand(welcome(), { [ENGINEER]: [1, 3], [BUILDER]: [13, 10] });
  const busy = turn(game, [cmd('port', ENGINEER)]);
  assert.equal(civ(busy).works.length, 1);
  const closed = resolveTurn(patch(busy, 'diplomacy', { ...dip(busy), missions: { portugal: {}, spain: {} } }), []);
  assert.deepEqual(said(closed.events, 'civilians/returned').map((r) => r.unit).sort(), [BUILDER, ENGINEER]);
  for (const id of [BUILDER, ENGINEER]) assert.equal(pol(closed.game).owners[game.board.cells[unit(closed.game, id)!.cell]!.province], 'portugal');
  assert.deepEqual([civ(closed.game).works, civ(closed.game).ports.includes(at(game, 1, 3))], [[], false]);
  // Война с Альбой закрывает посольство в тот же ход (Ю7).
  assert.deepEqual(said(resolveTurn(game, [foe('alba')]).events, 'civilians/returned').map((r) => r.unit), [BUILDER]);
  // Захватила держава, с которой мира не рвали, — домой, в столицу; воюющая — гибель.
  const grabbed = patch(busy, 'politics', { ...pol(busy), owners: { ...pol(busy).owners, 5: 'spain' } });
  const spared = resolveTurn(grabbed, []);
  assert.deepEqual(said(spared.events, 'civilians/returned'), [{ power: 'portugal', unit: BUILDER, cell: pol(busy).capitals.portugal }]);
  const taken = resolveTurn(patch(grabbed, 'diplomacy', { ...dip(grabbed), wars: [['portugal', 'spain']] }), []);
  assert.deepEqual(said(taken.events, 'civilians/died').map((d) => d.unit), [BUILDER]);
  assert.ok(unit(taken.game, ENGINEER));
});
