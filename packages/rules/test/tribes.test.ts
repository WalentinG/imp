// Племена на карте: правила Й2, Й12, Й13 и Й15 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GARRISON, TRIBE_GUARDS, TRIBE_WEALTH, landWorth } from '../src/content/index.ts';
import type { ReadCtx } from '../src/engine/index.ts';
import { resolveTurn, type Game } from '../src/index.ts';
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

test('Й15: чем богаче земля области, тем больше в ней полков; в столице их больше всего', () => {
  const kinds = (province: number): string[] => arm(tribes()).filter((r) => r.province === province).map((r) => `${r.owner}:${r.kind}`);
  const guards = (tribe: string, { pikemen, bowmen }: { pikemen: number; bowmen: number }): string[] => [...Array(pikemen).fill(`${tribe}:pikemen`), ...Array(bowmen).fill(`${tribe}:bowmen`)];
  const worth = (province: number): number => tribes().board.provinces.get(province)!.cells.reduce((sum, c) => sum + landWorth(tribes().board.cells[c]!.code), 0);
  assert.deepEqual([6, 7, 8].map((p) => TRIBE_WEALTH.filter((step) => worth(p) >= step).length), [1, 2, 0]);
  assert.deepEqual([kinds(6), kinds(7), kinds(8)], [guards('aztec', TRIBE_GUARDS.capital[1]), guards('aztec', TRIBE_GUARDS.province[2]), guards('tupi', TRIBE_GUARDS.capital[0])]);
  assert.deepEqual(kinds(5), GARRISON.map((kind) => `alba:${kind}`));
  assert.equal(new Set(arm(tribes()).map((r) => r.id)).size, arm(tribes()).length);
  // Руда идёт по шансу: гарнизон не выдаёт, что под горой на самом деле.
  assert.deepEqual(['t', 'i', 'd', 'M', 'b', '.'].map((code) => Math.round(landWorth(code))), [100, 50, 100, 75, 50, 0]);
});
