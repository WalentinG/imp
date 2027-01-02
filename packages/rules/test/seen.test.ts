// Партия глазами державы: свод «Соперники», Ъ4–Ъ7.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULES, createGame, resolveTurn, saveGame, seenBy, validate, viewFor, type Game } from '../src/index.ts';
import { admiral } from './admiral.ts';
import { PORTUGAL, TWO, civ, cmd, dice, duo, market, nav, patch, playTurn, shelf, tec } from './helpers.ts';
import { islands } from './islands.ts';
import { SIX } from './six.ts';

const ME = 'england';

/** Партия адмиралов, в которой уже есть флоты в море, науки в работе, планы и долги; разведка, помощь и деление трюмов — с подменой. */
const busy = ((): Game => {
  let game = islands();
  // До первого чужого флота с заданием у берега.
  while (game.state.turn <= 40 || !nav(game).ships.some((s) => s.owner !== ME && s.mission && s.mission.kind !== 'anchor')) game = resolveTurn(game, SIX.flatMap((p) => admiral(game, p))).game;
  const [cell, ore] = Object.entries(civ(game).deposits)[0]!;
  const [other] = Object.keys(civ(game).deposits).slice(1);
  game = patch(game, 'civilians', {
    ...civ(game),
    surveys: { ...civ(game).surveys, [ME]: { [cell]: ore }, spain: { [other!]: ore } },
    works: [...civ(game).works, ...[ME, 'spain'].map((power) => ({ unit: `${power}-explorer-1`, power, kind: 'survey', cell: 5, to: null, turnsLeft: 1 }))],
  });
  const part = (id: string): any => game.state.modules[id];
  game = patch(game, 'diplomacy', { ...part('diplomacy'), aid: { ...part('diplomacy').aid, [ME]: { alba: 100 }, spain: { alba: 500 } } });
  game = patch(game, 'transport', { split: { ...part('transport').split, [ME]: { timber: 1 }, spain: { timber: 2 } }, used: { ...part('transport').used, [ME]: 1, spain: 2 } });
  game = patch(game, 'technology', { ...part('technology'), france: { ...part('technology').france, plan: { hussars: 100 }, saved: { hussars: 60 } } });
  // Высадка видна (Щ53), поэтому тайной остаётся чужой дозор.
  const scout = nav(game).ships.find((s) => s.owner !== ME && s.mission)!.id;
  game = patch(game, 'navy', { ships: nav(game).ships.map((s) => (s.id === scout ? { ...s, mission: { kind: 'patrol', courage: 'normal' } } : s)) });
  return game;
})();

/** Пути, по которым два значения расходятся: «stock.france.money». */
function diff(a: any, b: any, path = ''): string[] {
  if (Object.is(a, b)) return [];
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [path];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], path ? `${path}.${k}` : k));
}

test('Ъ4: seenBy отдаёт ту же партию: поля на месте, своё не тронуто, сама партия не изменилась', () => {
  const before = saveGame(busy);
  const seen = seenBy(busy, ME);
  assert.equal(saveGame(busy), before);
  assert.deepEqual(Object.keys(seen), Object.keys(busy));
  assert.deepEqual(Object.keys(seen.state), Object.keys(busy.state));
  assert.deepEqual(Object.keys(seen.state.modules), Object.keys(busy.state.modules));
  for (const id of ['stock', 'credit', 'technology']) assert.deepEqual((seen.state.modules[id] as any)[ME], (busy.state.modules[id] as any)[ME], id);
  for (const [id, field] of [['industry', 'workers'], ['industry', 'plans'], ['trade', 'plans'], ['transport', 'split'], ['diplomacy', 'aid'], ['civilians', 'surveys']] as const)
    assert.deepEqual((seen.state.modules[id] as any)[field][ME], (busy.state.modules[id] as any)[field][ME], `${id}.${field}`);
  assert.deepEqual(nav(seen).ships.filter((s) => s.owner === ME), nav(busy).ships.filter((s) => s.owner === ME));
  // Приказы, которые боты отдают на полной партии, на увиденной принимаются так же.
  for (const power of SIX) for (const order of admiral(busy, power)) assert.deepEqual(validate(seenBy(busy, power), order), validate(busy, order));
  assert.throws(() => seenBy(busy, 'alba'), /Нет державы/);
});

test('Ъ5: карта, полки, корабли, форты, рабочие, войны, отношения, цены и открытые науки видны всем', () => {
  for (const power of SIX) {
    const seen = seenBy(busy, power);
    const same = (id: string, field: string): void => assert.deepEqual((seen.state.modules[id] as any)[field], (busy.state.modules[id] as any)[field], `${id}.${field}`);
    assert.equal(seen.board, busy.board);
    for (const id of ['army', 'politics']) assert.deepEqual(seen.state.modules[id], busy.state.modules[id]);
    for (const field of ['relations', 'missions', 'wars', 'offers', 'pacts', 'standing', 'alliances', 'calls', 'pleas', 'proposals', 'unions']) same('diplomacy', field);
    for (const field of ['units', 'levels', 'roads', 'rails', 'ports', 'towns', 'forts']) same('civilians', field);
    same('trade', 'prices');
    const open = (game: Game): unknown => nav(game).ships.map(({ mission, ...rest }) => rest);
    assert.deepEqual(open(seen), open(busy));
    for (const p of SIX) assert.deepEqual(tec(seen)[p]!.known, tec(busy)[p]!.known);
    const crews = (game: Game): unknown => Object.entries((game.state.modules.industry as any).workers).map(([p, own]) => [p, Object.values(own as object).map((crew) => crew.total)]);
    assert.deepEqual(crews(seen), crews(busy));
    assert.deepEqual(viewFor(seen, power), viewFor(busy, power));
  }
});

test('Ъ6: скрыты чужие склад, долг, больные, планы, вложения и задания; месторождения и случайность — от всех', () => {
  const seen = seenBy(busy, ME);
  const paths = diff(busy.state, seen.state).map((p) => p.replace(/^modules\./, ''));
  const allowed = /^(seed|rng\.\w+|(stock|credit)\.(?!england)\w+\..+|industry\.(workers\.(?!england)\w+\.\w+\.sick|plans\.(?!england).+)|trade\.plans\.(?!england).+|transport\.(split|used)\.(?!england).+|diplomacy\.aid\.(?!england).+|technology\.(?!england)\w+\.(plan|saved)\..+|navy\.ships\.\d+\.mission\..+|civilians\.(deposits\..+|surveys\.(?!england).+|works\..+))$/;
  assert.deepEqual(paths.filter((p) => !allowed.test(p)), []);
  // И наоборот: всё это в партии было и стало пустым.
  for (const [id, name] of [['stock', 'stock.france'], ['credit', 'credit.france'], ['plans', 'trade.plans.spain'], ['aid', 'diplomacy.aid.spain'], ['split', 'transport.split.spain'], ['science', 'technology.france'], ['fleet', 'navy.ships'], ['ore', 'civilians.deposits'], ['surveys', 'civilians.surveys.spain'], ['seed', 'seed'], ['rng', 'rng']])
    assert.ok(paths.some((p) => p.startsWith(name!)), id);
  assert.ok(Object.values(shelf(seen, 'france')).every((n) => n === 0));
  assert.deepEqual(civ(seen).deposits, civ(seen).surveys[ME]);
  assert.deepEqual(civ(seen).works.filter((w) => w.kind === 'survey').map((w) => w.power), [ME]);
  assert.ok(nav(seen).ships.every((s) => s.owner === ME || !s.mission || s.mission.kind === 'anchor' || s.mission.kind === 'landing'));
});

test('Ъ6: чужое скрытое меняется — увиденное прежнее', () => {
  const other = createGame(busy.grid, { powers: SIX, modules: busy.state.settings.modules }, 777);
  const swap = (id: string, field?: string): unknown => {
    const [mine, theirs] = [busy.state.modules[id] as any, other.state.modules[id] as any];
    const rows = (a: any, b: any): any => ({ ...b, [ME]: a[ME] });
    return field ? { ...mine, [field]: rows(mine[field], theirs[field]) } : rows(mine, theirs);
  };
  let game: Game = { ...busy, state: { ...busy.state, seed: 777, rng: other.state.rng } };
  for (const id of ['stock', 'credit']) game = patch(game, id, swap(id));
  game = patch(game, 'trade', swap('trade', 'plans'));
  game = patch(game, 'diplomacy', swap('diplomacy', 'aid'));
  game = patch(game, 'industry', swap('industry', 'plans') as object);
  game = patch(game, 'civilians', { ...civ(game), deposits: {} });
  assert.notEqual(saveGame(game), saveGame(busy));
  assert.deepEqual(seenBy(game, ME), seenBy(busy, ME));
});

test('Ъ6: посреди хода чужих приказов, событий и вопросов не видно', () => {
  const game = createGame(PORTUGAL, { powers: ['portugal', 'spain'], modules: TWO }, 1, [...MODULES, dice, market]);
  let now = game;
  while (now.state.turn < 10) now = playTurn(now).game;
  const waiting = resolveTurn(now, [{ power: 'portugal', order: 'ping', n: 1 }, { power: 'spain', order: 'ping', n: 2 }]).game;
  const { pending } = seenBy(waiting, 'spain').state;
  assert.deepEqual([pending!.orders, pending!.events, pending!.questions.map((q) => q.power)], [[{ power: 'spain', order: 'ping', n: 2 }], [], ['spain']]);
});

test('Ъ7: знание одно: от настроек и уровня не зависит, увиденное дважды — то же', () => {
  assert.equal(seenBy.length, 2); // ни уровня, ни характера функция не принимает
  const seen = seenBy(busy, ME);
  assert.deepEqual(seenBy(seen, ME), seen);
  const harder: Game = { ...busy, state: { ...busy.state, settings: { ...busy.state.settings, modules: { ...busy.state.settings.modules, level: 'hardest' } } } };
  assert.deepEqual(seenBy(harder, ME).state.modules, seen.state.modules);
  const scouted = resolveTurn(resolveTurn(duo(), [cmd('move', 'portugal-explorer-1', 2, 5)]).game, [cmd('prospect', 'portugal-explorer-1')]).game;
  assert.deepEqual(civ(seenBy(scouted, 'spain')).deposits, {});
});
