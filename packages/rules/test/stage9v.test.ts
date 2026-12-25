// Приёмка части 9в свода «Новый Свет»: Португалия высаживается у ацтеков без войны, делает тупи колонией, а за столицу ацтеков с испанской покупкой объявляет войну. Всё — своими приказами.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS, type Bundle, type Good } from '../src/content/index.ts';
import { applyChanges, boardChanges, loadGame, resolveTurn, saveGame, viewFor, type Change, type Game, type GameEvent, type Order } from '../src/index.ts';
import { mission, sail, why } from './fleets.ts';
import { go, hit } from './front.ts';
import { arm, at, civ, cmd, deal, patch, pol, shelf } from './helpers.ts';
import { aid, foe, said, to } from './lands.ts';
import { names } from './raiders.ts';
import { tribes } from './tribes.ts';

const [P, S] = ['portugal', 'spain'];
/** Ацтеков здесь столько, чтобы их брали три рыцаря: приёмка — о высадке и колонии, а не о силе гарнизона (Й15). */
const thin = (game: Game): Game => patch(game, 'army', { regiments: arm(game).filter((r) => r.owner !== 'aztec' || Number(r.id.split('-')[2]) <= 3) });
const start = (): Game =>
  thin(tribes({
    navy: { start: ['carrack', 'carrack', 'carrack', 'carrack'] },
    stock: { start: { grain: 900, fish: 100, meat: 300, cloth: 60, castIron: 20, horses: 10, paper: 20, money: 60_000 } },
    technology: { known: ['diplomaticExpertise', 'merchantCompanies'] },
    trade: { minors: [{ id: 'tupi', buys: { cloth: 1 } }] },
  }));
const [FIRST, SECOND] = [names('carrack', 2), names('carrack', 2, P, 3)];
const [MINE, THEIRS] = ['portugal-merchant-1', 'spain-merchant-1'];
const spanish = (order: Order): Order => ({ ...order, power: S });
const hire = (power: string): Order => ({ power, order: 'hire', kind: 'merchant' });
const enlist: Order = { power: P, order: 'enlist', kind: 'knights', count: 3 };
const bids = (): Order[] => [deal(P, { sugarCane: 1 }, { cloth: 1 }), deal(S, { sugarCane: 1 }, { cloth: 1 })];
/** Ход, в который тупи соглашаются стать колонией. */
const COLONY = 18;
const SCRIPT: Readonly<Record<number, (game: Game) => Order[]>> = {
  1: (g) => [sail(g, FIRST, 3, P), sail(g, SECOND, 4, P), sail(g, ['spain-carrack-1'], 3, S), sail(g, ['spain-carrack-2'], 4, S)],
  2: (g) => [sail(g, FIRST, 'home', P), sail(g, SECOND, 2, P), to('tupi', 'consulate'), to('tupi', 'consulate', S), to('aztec', 'consulate', S), hire(P), hire(S)],
  3: () => [to('tupi', 'embassy'), to('tupi', 'embassy', S), to('aztec', 'embassy', S)],
  4: () => [aid({ tupi: 3000 }), { power: P, order: 'pact', minor: 'tupi' }, cmd('move', MINE, 12, 2), spanish(cmd('move', THEIRS, 14, 0))],
  5: () => [cmd('buy', MINE), spanish(cmd('buy', THEIRS)), enlist],
  6: () => [spanish(cmd('move', THEIRS, 3, 4))],
  7: () => [spanish(cmd('buy', THEIRS)), mission(SECOND, 'landing', { to: 7 }, P)],
  8: () => [hit(7, ...names('knights', 3))],
  [COLONY]: () => [to('tupi', 'join')],
  19: (g) => [{ ...go(7, ...arm(g).filter((r) => r.province === 8).map((r) => r.id)), power: P }, ...bids()],
  20: () => [foe(S), ...bids()],
  21: (g) => [{ ...hit(6, ...arm(g).filter((r) => r.owner === P).map((r) => r.id)), power: P }],
};
const TURNS = 23;

const games: Game[] = [start()];
const log: (readonly GameEvent[])[] = [[]];
for (let n = 1; n <= TURNS; n++) {
  const result = resolveTurn(games.at(-1)!, SCRIPT[n]?.(games.at(-1)!) ?? []);
  games.push(result.game);
  log.push(result.events);
}
const last = games.at(-1)!;

test('приёмка 9в: на племя высаживаются без войны, а на область с чужой покупкой идут только после объявления', () => {
  log.forEach((events, n) => assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused/.test(e.type)), [], `ход ${n}`));
  const taken = log.flatMap((events, n) => said(events, 'army/captured').map((c) => [n, c.power, c.from, c.province]));
  assert.deepEqual(taken, [[8, P, 'aztec', 7], [21, P, 'aztec', 6]]);
  assert.deepEqual(log.flatMap((events, n) => said(events, 'diplomacy/war').map((w) => [n, w.power, w.to])), [[20, P, S]]);
  const raid = (n: number): string => why(games[n]!, hit(6, ...names('knights', 3)));
  assert.deepEqual([raid(8), raid(19), raid(20)], ['войны с spain нет', 'войны с spain нет', 'принят']);
  assert.deepEqual([pol(last).owners[6], pol(last).owners[7], pol(last).owners[8], pol(last).colonies], [P, P, 'tupi', { tupi: P }]);
});

test('приёмка 9в: колония торгует, хозяин покупает первым, прибыль вся его, чужие покупки пропали', () => {
  assert.deepEqual(said(log[COLONY]!, 'politics/colonized'), [{ power: P, tribe: 'tupi' }]);
  assert.deepEqual(said(log[COLONY]!, 'civilians/lotLost'), [{ power: S, cell: at(last, 14, 0) }]);
  assert.deepEqual(civ(games[COLONY]!).lots, { [at(last, 12, 2)]: P, [at(last, 3, 4)]: S });
  for (const n of [19, 20]) {
    const deals = said(log[n]!, 'trade/deal').filter((d) => [d.seller, d.buyer].includes('tupi'));
    const bought = deals.find((d) => d.seller === 'tupi');
    assert.deepEqual([bought.buyer, deals.find((d) => d.buyer === 'tupi').seller], [P, P], `ход ${n}`);
    assert.deepEqual(said(log[n]!, 'trade/profit'), [{ power: P, country: 'tupi', money: bought.price }]);
  }
  assert.deepEqual(civ(last).lots, { [at(last, 12, 2)]: P });
});

test('приёмка 9в: склад обеих держав сходится каждый ход', () => {
  const total = (bundles: Bundle[], good: Good): number => bundles.reduce((sum, b) => sum + (b[good] ?? 0), 0);
  for (const power of [P, S])
    for (let n = 1; n <= TURNS; n++) {
      const [was, now] = [shelf(games[n - 1]!, power), shelf(games[n]!, power)];
      const of = (type: string): any[] => said(log[n]!, type).filter((d) => d.power === power);
      const came = of('stock/received').map((d) => d.goods);
      const gone = of('stock/spent').map((d) => d.cost);
      const change = of('stock/account').reduce((sum, d) => sum + d.change, 0);
      for (const good of GOODS) assert.equal(now[good], was[good] + total(came, good) - total(gone, good) + (good === 'money' ? change : 0), `${power}, ${good}, ход ${n}`);
    }
});

test('приёмка 9в: через сохранение совпадает точь-в-точь, снимок и changes сходятся', () => {
  let game = start();
  let boards = [P, S].map((p) => applyChanges(null, boardChanges(null, viewFor(game, p))));
  for (let n = 1; n <= TURNS; n++) {
    game = loadGame(saveGame(game));
    game = resolveTurn(game, SCRIPT[n]?.(game) ?? []).game;
    assert.equal(saveGame(game), saveGame(games[n]!));
    boards = [P, S].map((p, i) => applyChanges(boards[i]!, JSON.parse(JSON.stringify(boardChanges(viewFor(games[n - 1]!, p), viewFor(game, p)))) as Change[]));
    assert.deepEqual(boards, [P, S].map((p) => viewFor(game, p)));
  }
});
