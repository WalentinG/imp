// Племена на карте: правила Й2, Й12, Й13 и Й15 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GARRISON, REGIMENT_KINDS, SETTLED, TRIBE_ARMIES, landWorth } from '../src/content/index.ts';
import type { ReadCtx } from '../src/engine/index.ts';
import { resolveTurn, validate, type Game } from '../src/index.ts';
import { settleTribe, tendTribe } from '../src/modules/army/tribes.ts';
import { minorsLeft, minorsOnMap, provincesToWin, tribesOnMap } from '../src/modules/politics/api.ts';
import { minorsAt } from '../src/modules/trade/minors.ts';
import { arm, at, cells, civ, patch, pol } from './helpers.ts';
import { dip, said } from './lands.ts';
import { tribes } from './tribes.ts';

const given = (game: Game, owners: Record<number, string>): Game => patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, ...owners } });

test('Й2: для победы считаются только области Старого Света — и нужные, и свои', () => {
  const game = tribes();
  assert.equal(provincesToWin(game.board, game.state.settings), 3); // областей 8, в Старом Свете 5
  const far = resolveTurn(given(game, { 6: 'portugal', 7: 'portugal', 8: 'portugal' }), []); // пять областей, дома две
  assert.deepEqual(said(far.events, 'politics/won'), []);
  const home = resolveTurn(given(game, { 4: 'portugal', 8: 'portugal' }), []);
  assert.deepEqual(said(home.events, 'politics/won'), [{ power: 'portugal', provinces: 3, needed: 3 }]);
});

test('Й12: племя владеет землёй с начала: клетки и порт — только у столицы; фортов и отрядов нет', () => {
  const game = tribes();
  const { settings } = game.state;
  assert.deepEqual([minorsOnMap(settings), tribesOnMap(settings), minorsLeft(settings, pol(game))], [['alba', 'aztec', 'tupi'], ['aztec', 'tupi'], ['alba', 'aztec', 'tupi']]);
  assert.equal(pol(game).capitals.aztec, at(game, 4, 4));
  const land = civ(game);
  assert.deepEqual(cells(game, [3, 4], [4, 3], [1, 2], [1, 1], [2, 3]).map((c) => land.levels[c]), [1, 1, undefined, undefined, undefined]);
  const [capital, inland, tupi] = cells(game, [4, 4], [2, 2], [12, 3]);
  assert.deepEqual([capital, inland, tupi].map((c) => land.ports.includes(c!)), [true, false, true]);
  assert.deepEqual(Object.keys(land.forts).map(Number), cells(game, [2, 9], [7, 9], [13, 9], [2, 11], [7, 11]));
  assert.ok(land.units.every((u) => ['portugal', 'spain'].includes(u.power)));
  assert.deepEqual(Object.keys(dip(game).relations.spain!), ['alba', 'aztec', 'tupi']);
});

test('Й13: племя продаёт своё сырьё и покупает по trade.minors; богатств не продаёт', () => {
  const game = tribes({ trade: { minors: [{ id: 'aztec', buys: { cloth: 1 } }] } });
  const [mine] = cells(game, [2, 1]);
  const rich = patch(game, 'civilians', { ...civ(game), levels: { ...civ(game).levels, ...Object.fromEntries(cells(game, [1, 2], [1, 1], [1, 3], [2, 3]).map((c) => [c, 1])), [mine!]: 1 }, deposits: { [mine!]: 'silver' } });
  const order = { power: 'portugal', order: 'trade', bids: { sugarCane: 5, tobacco: 1, furs: 1 }, offers: { cloth: 1 } };
  const deals = said(resolveTurn(rich, [order]).events, 'trade/deal');
  assert.ok(deals.length > 0 && deals.every((d) => [d.seller, d.buyer].includes('aztec')));
  const sold = Object.fromEntries(deals.filter((d) => d.seller === 'aztec').map((d) => [d.good, d.count]));
  assert.deepEqual(sold, { sugarCane: 2, tobacco: 1, furs: 1 });
  const { sells } = minorsAt({ ...rich, ...rich.state, read: (id: string) => rich.state.modules[id] } as unknown as ReadCtx).find((m) => m.id === 'aztec')!;
  assert.deepEqual(sells, { tobacco: 2, sugarCane: 2, furs: 1, timber: 1 }); // серебро на клетке есть, в продаже его нет
  assert.ok(deals.some((d) => d.buyer === 'aztec' && d.good === 'cloth'));
});

const kinds = (game: Game, province: number): string[] => arm(game).filter((r) => r.province === province).map((r) => `${r.owner}:${r.kind}`);
const count = (game: Game, province: number, kind: string): number => kinds(game, province).filter((k) => k.endsWith(`:${kind}`)).length;
/** Партия на ходу `turn`. */
const onTurn = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });

test('Й15: у каждого племени свой упор; больше всего полков в столице, потом в твердыне — самой богатой области', () => {
  const game = tribes();
  assert.deepEqual([6, 7, 8].map((p) => kinds(game, p).length), [TRIBE_ARMIES.aztec!.sizes[2], TRIBE_ARMIES.aztec!.sizes[1], TRIBE_ARMIES.tupi!.sizes[2]]);
  assert.deepEqual([count(game, 6, 'spearmen'), count(game, 6, 'clubmen'), count(game, 6, 'archers'), count(game, 8, 'archers')], [8, 6, 2, 10]);
  assert.ok(arm(game).every((r) => r.kind !== 'horseWarriors'));
  assert.deepEqual(kinds(game, 5), GARRISON.map((kind) => `alba:${kind}`));
  assert.equal(new Set(arm(game).map((r) => r.id)).size, arm(game).length);
  // Руда идёт по шансу: гарнизон не выдаёт, что под горой на самом деле.
  assert.deepEqual(['t', 'i', 'd', 'M', 'b', '.'].map((code) => Math.round(landWorth(code))), [100, 50, 100, 75, 50, 0]);
});

test('Й56: окраина племени — самая бедная область у моря: три полка, но хотя бы на один меньше обычной', () => {
  const game = tribes();
  const politics = { ...pol(game), owners: { ...pol(game).owners, 1: 'aztec', 2: 'aztec', 3: 'aztec', 4: 'aztec' } };
  const posts = (tribe: string): number[] => {
    const all = settleTribe([], game.board, { ...politics, owners: Object.fromEntries(Object.entries(politics.owners).map(([p, o]) => [p, o === 'aztec' ? tribe : o])), capitals: { ...politics.capitals, [tribe]: politics.capitals.aztec! } }, tribe);
    return [...new Set(all.map((r) => r.province))].map((p) => all.filter((r) => r.province === p).length).sort((a, b) => a - b);
  };
  assert.deepEqual(posts('aztec'), [3, 5, 5, 5, 12, 16]);
  assert.deepEqual(posts('chibcha'), [2, 3, 3, 3, 6, 8]);
});

test('Й15: войска племён держава не нанимает', () => {
  const { game } = resolveTurn(tribes(), []);
  assert.deepEqual(validate(game, { power: 'portugal', order: 'enlist', kind: 'horseWarriors', count: 1 }), { ok: false, reason: 'нет такого вида полка' });
  assert.ok(!REGIMENT_KINDS.some((kind) => kind in SETTLED));
});

test('Й52: на 30-м, 60-м и 90-м ходу в каждой области племени ещё полк; в прочие ходы не растут', () => {
  const size = (turn: number): number[] => [6, 7, 8].map((p) => kinds(resolveTurn(onTurn(tribes(), turn), []).game, p).length);
  assert.deepEqual([29, 30, 31, 60, 90, 120].map(size), [[16, 12, 12], [17, 13, 13], [16, 12, 12], [17, 13, 13], [17, 13, 13], [16, 12, 12]]);
  // Колония — войска хозяина: не растёт.
  const colony = patch(onTurn(tribes(), 30), 'politics', { ...pol(tribes()), colonies: { aztec: 'portugal' } });
  assert.deepEqual([6, 7].map((p) => kinds(resolveTurn(colony, []).game, p).length), [16, 12]);
});

test('Й53: конные племена пересаживаются сами: половина будущих конных на 60-м ходу, все — на 90-м; потери и медали остаются', () => {
  const game = tribes();
  const politics = { ...pol(game), owners: { ...pol(game).owners }, capitals: pol(game).capitals };
  for (const p of [6, 7]) politics.owners[p] = 'sioux';
  politics.capitals = { ...politics.capitals, sioux: politics.capitals.aztec! };
  const horses = (list: readonly { kind: string; province: number }[]): number[] => [6, 7].map((p) => list.filter((r) => r.province === p && r.kind === 'horseWarriors').length);
  let army = settleTribe([], game.board, politics, 'sioux');
  assert.deepEqual(horses(army), [0, 0]);
  army = army.map((r) => ({ ...r, losses: 25, points: 15 }));
  const horsed: number[][] = [];
  for (const turn of [30, 60, 90]) horsed.push(horses((army = tendTribe(army, game.board, politics, 'sioux', turn, new Set(army.map((r) => r.id))))));
  assert.deepEqual(horsed, [[0, 0], [4, 3], [9, 8]]); // 80% от 11 и 9, пополам; 80% от 12 и 10
  assert.ok(army.filter((r) => r.kind === 'horseWarriors').slice(0, 9).every((r) => r.losses === 25 && r.points === 15));
  // Освобождённое племя (Й44) сразу такое, каким выросло бы.
  assert.deepEqual(horses(settleTribe([], game.board, politics, 'sioux', 90)), [9, 8]);
});

test('Й54: раненый полк племени лечится, если не дрался; у малой страны Старого Света — нет', () => {
  const game = tribes();
  const hurt = patch(game, 'army', { regiments: arm(game).map((r) => ({ ...r, losses: 25 })) });
  const after = arm(resolveTurn(hurt, []).game);
  assert.ok(after.filter((r) => r.owner === 'aztec').every((r) => r.losses === 15));
  assert.ok(after.filter((r) => r.owner === 'alba').every((r) => r.losses === 25));
  const [one] = arm(hurt).filter((r) => r.owner === 'aztec');
  assert.equal(tendTribe(arm(hurt), game.board, pol(game), 'aztec', 5, new Set([one!.id])).find((r) => r.id === one!.id)!.losses, 25);
});
