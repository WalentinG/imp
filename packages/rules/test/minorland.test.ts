// Земля малых стран на карте и торговля с неё: правила З2–З4, В6–В8 свода «Дипломатия», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, resolveTurn, validate, viewFor, type Game, type Grid } from '../src/index.ts';
import type { Deal, Lots, Priced } from '../src/modules/trade/api.ts';
import type { Minor } from '../src/modules/trade/minors.ts';
import { at, cells, civ, cmd, deal, patch, BUILDER, PORTUGAL } from './helpers.ts';

/** Испания у Алекса, Альба — всё остальное: столица Лиссабон и город Порту. */
const ALBA = { politics: { powers: { spain: { provinces: [3], capital: [9, 4] } }, minors: { alba: { provinces: [1, 2, 4, 5] } } } };
const alba = (seed = 1): Game => createGame(PORTUGAL, { powers: ['spain'], modules: ALBA }, seed);

test('З2: свои клетки вокруг каждого города страны — уровень 1, если дают ресурс; руда — только где есть месторождение', () => {
  const seen = { ore: 0, empty: 0 };
  for (let seed = 1; seed <= 10; seed++) {
    const game = alba(seed);
    const { levels, deposits } = civ(game);
    const around = new Set(cells(game, [4, 4], [5, 1]).flatMap((town) => game.board.cells[town]!.neighbors));
    for (const cell of game.board.cells) {
      if (![1, 2, 4, 5].includes(cell.province)) continue;
      const { resource, needsSurvey } = cell.terrain!;
      const ready = around.has(cell.id) && !!resource && (!needsSurvey || cell.id in deposits);
      assert.equal(levels[cell.id], ready ? 1 : undefined, `партия ${seed}, клетка ${cell.x},${cell.y}`);
      if (around.has(cell.id) && needsSurvey) seen[cell.id in deposits ? 'ore' : 'empty']++;
    }
  }
  assert.ok(seen.ore > 0 && seen.empty > 0);
});

test('З3: в каждом городе страны у воды или реки стоит порт; столица в board — без порта, как у держав', () => {
  const game = alba();
  assert.deepEqual(civ(game).ports, cells(game, [5, 1], [4, 4]));
  assert.deepEqual(viewFor(game, 'spain').ports, [{ x: 5, y: 1 }]);
  // Город без воды вокруг и без реки — без порта.
  const dry: Grid = { version: 1, layout: 'staggered', w: 7, h: 3, seed: 1, cells: ['gggg~gg', 'gggg~gg', 'gggg~gg'], provinces: ['1111022', '1111022', '1111022'], towns: [{ x: 1, y: 1, type: 'capital', name: 'A' }, { x: 5, y: 1, type: 'capital', name: 'B' }] };
  const inland = createGame(dry, { powers: ['spain'], modules: { politics: { powers: { spain: { provinces: [2] } }, minors: { alba: { provinces: [1] } } } } }, 1);
  assert.deepEqual(civ(inland).ports, []);
});

test('З4: страна ничего не строит, и чужой отряд на её земле тоже: уровни её клеток не меняются', () => {
  let game = alba();
  const { levels, ports } = civ(game);
  assert.ok(civ(game).units.every((u) => u.power === 'spain'));
  for (let i = 0; i < 12; i++) game = resolveTurn(game, []).game;
  assert.deepEqual([civ(game).levels, civ(game).ports], [levels, ports]);
  const builder = BUILDER.replace('portugal', 'spain');
  const field = at(game, 4, 1); // пшеница у Порту
  const order = { ...cmd('improve', builder), power: 'spain' };
  const there = patch(game, 'civilians', { ...civ(game), units: civ(game).units.map((u) => (u.id === builder ? { ...u, cell: field } : u)) });
  assert.deepEqual(validate(there, order), { ok: false, reason: 'нет посольства' });
});

/** Альба на карте; на торгах — страны из списка. */
const market = (minors: Minor[]): Game => createGame(PORTUGAL, { powers: ['spain'], modules: { ...ALBA, trade: { minors } } }, 1);
/** Что предлагают малые страны за ход: заявка Испании больше, чем у них есть. */
const bought = (game: Game, bids: Lots): string[] =>
  resolveTurn(game, [deal('spain', bids)]).events.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal).map((d) => `${d.seller}→${d.buyer} ${d.good} ${d.count}`);

test('В6: страна на карте каждый ход продаёт всё сырьё своей земли; еду не продаёт, списка sells у неё нет', () => {
  const game = market([{ id: 'alba' }]);
  const ores: Lots = {};
  for (const [cell, ore] of Object.entries(civ(game).deposits)) if (civ(game).levels[Number(cell)] && ore) ores[ore as keyof Lots] = (ores[ore as keyof Lots] ?? 0) + 1;
  // Без земли Алекса шерсти одна; весь пример раздела 2 — в приёмке 6а. Зерно и мясо земля тоже даёт, но на торгах их нет.
  const supply = (g: Game) => Object.fromEntries(resolveTurn(g, []).events.filter((e) => e.type === 'trade/priced').map((e) => e.data as Priced).map((d) => [d.good, d.supply]));
  assert.deepEqual(supply(game), { wool: 1, timber: 2, ...ores });
  assert.ok(Object.keys(civ(game).levels).some((id) => ['grain', 'meat'].includes(game.board.cells[Number(id)]!.terrain!.resource!)));
  assert.deepEqual(bought(game, { wool: 4 }), ['alba→spain wool 1']);
  assert.deepEqual(bought(resolveTurn(game, [deal('spain', { wool: 4 })]).game, { wool: 4 }), ['alba→spain wool 1']);
  // Уровень клетки вырос — и продажа вместе с ним.
  const sheep = game.board.cells.find((c) => c.terrain?.resource === 'wool' && civ(game).levels[c.id] && c.province !== 3)!;
  const rich = patch(game, 'civilians', { ...civ(game), levels: { ...civ(game).levels, [sheep.id]: 3 } });
  assert.deepEqual(bought(rich, { wool: 6 }), ['alba→spain wool 3']);
  assert.throws(() => market([{ id: 'alba', sells: { coal: 1 } }]), /alba стоит на карте/);
});

test('В7: покупки страны на карте задаёт trade.minors; страны, которой там нет, на торгах нет', () => {
  const sold = (game: Game): string[] => resolveTurn(game, [deal('spain', {}, { cloth: 3 })]).events.filter((e) => e.type === 'trade/deal').map((e) => (e.data as Deal)).map((d) => `${d.buyer} ${d.good} ${d.count}`);
  assert.deepEqual(sold(market([{ id: 'alba', buys: { cloth: 2 } }])), ['alba cloth 2']);
  assert.deepEqual(sold(market([])), []);
  assert.deepEqual(bought(market([]), { wool: 4 }), []);
});

test('В8: страна из trade.minors, которой нет на карте, торгует списком из настройки, рядом со страной с карты', () => {
  const game = market([{ id: 'saxony', sells: { wool: 1, coal: 2 } }, { id: 'alba' }]);
  assert.deepEqual(bought(game, { wool: 3 }), ['saxony→spain wool 1', 'alba→spain wool 1']);
  assert.ok(!JSON.stringify(game.state.modules.politics).includes('saxony'));
});
