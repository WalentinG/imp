// Бот: свод «Соперники», Ъ2, Ъ3, Ъ8 и приёмка 10а на трёх картах.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { createGame, loadGame, resolveTurn, saveGame, seenBy, validate, type Game, type GameEvent, type Order, type PowerId } from '@imp/rules';
import { REGIMENT_KINDS } from '@imp/rules/content';
import { bot, first, planned, type Bot } from '../src/index.ts';
import { MAPS, MAP_NAMES, SIX, type MapName } from '../tournament/maps.ts';
import { realGame, worldOf } from '../tournament/fair/game.ts';
import { TURNS, play } from '../tournament/play.ts';

interface Step {
  readonly game: Game;
  readonly orders: Readonly<Record<PowerId, Order[]>>;
  readonly events: readonly GameEvent[];
}

/** Вся партия карты до последнего хода, даже после победы; считается один раз на версию и номер. */
const runs = new Map<Bot, Map<string, Step[]>>([[bot, new Map()], [first, new Map()]]);
function run(map: MapName, who = bot, seed = 1): Step[] {
  const done = runs.get(who)!;
  const key = `${map} ${seed}`;
  if (done.has(key)) return done.get(key)!;
  const steps: Step[] = [];
  let game = MAPS[map](seed);
  for (let i = 0; i < TURNS; i++) {
    const orders = Object.fromEntries(SIX.map((p) => [p, who(seenBy(game, p), p)]));
    const result = resolveTurn(game, Object.values(orders).flat());
    steps.push({ game, orders, events: result.events });
    game = result.game;
  }
  done.set(key, steps);
  return steps;
}
const said = (steps: readonly Step[], type: string): any[] => steps.flatMap((s) => s.events.filter((e) => e.type === type).map((e) => e.data));

for (const map of MAP_NAMES) {
  test(`Ъ2, ${map}: то же состояние — те же приказы, памяти у бота нет`, () => {
    const steps = run(map);
    // В обратном порядке и через сохранение: ни прошлый вызов, ни тот же ли это объект, не важно.
    for (const { game, orders } of steps.filter((_, i) => i % 10 === 5).reverse()) {
      const copy = loadGame(saveGame(game));
      for (const p of [...SIX].reverse()) assert.deepEqual(bot(seenBy(copy, p), p), orders[p], `ход ${game.state.turn}, ${p}`);
    }
  });

  test(`Ъ4, ${map}: на увиденном и на полной партии приказы одни и те же`, () => {
    for (const { game, orders } of run(map)) for (const p of SIX) assert.deepEqual(bot(game, p), orders[p], `ход ${game.state.turn}, ${p}`);
  });

  test(`приёмка 10а, ${map}: ${TURNS} ходов без отказов приказам, рабочие умирают только у того, кто потерял землю`, () => {
    const steps = run(map);
    assert.deepEqual(said(steps, 'engine/orderRejected'), []);
    assert.deepEqual(said(steps, 'stock/refused'), []);
    const robbed = new Set<PowerId>();
    for (const step of steps) {
      for (const { from } of said([step], 'politics/captured')) robbed.add(from);
      assert.deepEqual(said([step], 'industry/fed').filter((d) => d.died > 0 && !robbed.has(d.power)), []);
    }
  });
}

test('Ъ3: бот отдаёт только свои приказы, такие же, какие принимают от человека', () => {
  for (const map of MAP_NAMES)
    for (const { game, orders } of run(map).filter((_, i) => i % 5 === 0))
      for (const p of SIX)
        for (const order of orders[p]!) {
          assert.equal(order.power, p);
          assert.deepEqual(validate(game, order), { ok: true });
        }
});

test('Ъ3: чужих приказов этого хода бот не знает', () => {
  // Что бы ни приказали остальные, приказы бота считаются по состоянию до хода и прежние.
  const { game, orders } = run('border')[60]!;
  resolveTurn(game, SIX.slice(1).flatMap((p) => orders[p]!));
  assert.deepEqual(bot(seenBy(game, SIX[0]), SIX[0]), orders[SIX[0]]);
  assert.equal(bot.length, 2);
});

/** Та же карта с другими именами держав и малых стран; порядок по алфавиту обратный. */
function renamed(map: MapName, names: ReadonlyMap<string, string>): Game {
  const game = MAPS[map](1);
  const text = (value: unknown): any => JSON.parse([...names].reduce((s, [old, name]) => s.replaceAll(`"${old}"`, `"${name}"`), JSON.stringify(value)));
  return createGame(game.grid, text({ powers: SIX, modules: game.state.settings.modules }), 1);
}

test('Ъ8: от имён стран решения не зависят', () => {
  const countries = [...SIX, 'alba', 'bern', 'corsica', 'denmark', 'flanders', 'genoa'];
  const names = new Map(countries.map((name, i) => [name, `land${String.fromCharCode(122 - i)}`]));
  const rename = (orders: Order[]): unknown => JSON.parse([...names].reduce((s, [old, name]) => s.replaceAll(old, name), JSON.stringify(orders)));
  for (const map of MAP_NAMES) {
    let game = renamed(map, names);
    for (const { orders } of run(map).slice(0, 100)) {
      const now = SIX.map((p) => bot(seenBy(game, names.get(p)!), names.get(p)!));
      assert.deepEqual(now, SIX.map((p) => rename(orders[p]!)), `${map}, ход ${game.state.turn}`);
      game = resolveTurn(game, now.flat()).game;
    }
  }
});

test('Ъ8: имён стран нет и в коде бота; они только в таблице характеров', () => {
  const src = new URL('../src/', import.meta.url);
  for (const file of (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !['character.ts', 'plan.ts'].includes(f)))
    assert.doesNotMatch(readFileSync(new URL(file, src), 'utf8'), /england|france|holland|portugal|spain|sweden|saxony|alba|Англи|Франци|Голланди|Португали|Испани|Швеци/i, file);
});

test('версия 1 — все пятеро в одном: растёт, воюет по суше и с моря, дружит со странами и держит союзника', () => {
  const count = (map: MapName, type: string): number => said(run(map, first), type).length;
  for (const map of MAP_NAMES) for (const type of ['industry/recruited', 'army/enlisted', 'diplomacy/war', 'diplomacy/allied', 'technology/learned']) assert.ok(count(map, type) > 0, `${map}: ${type}`);
  assert.ok([1, 2, 3].some((seed) => said(run('border', first, seed), 'army/captured').length > 0)); // Ч29: версия 1 на поход не копит, захват есть не в каждой партии
  assert.ok(count('islands', 'navy/built') > 0 && said(run('islands', first), 'navy/landing').some((l) => l.landed) && count('islands', 'army/captured') > 0);
  for (const type of ['diplomacy/opened', 'diplomacy/pact', 'diplomacy/joined']) assert.ok(count('neighbours', type) > 0, type);
  // Где до всех можно дойти, флот не строят.
  assert.deepEqual([count('border', 'navy/built'), count('neighbours', 'navy/built')], [0, 0]);
});

test('приёмка 10б: есть полки эпохи 3, галеон или фрегат; боёв без полков защитника меньше половины; война и захваты есть', () => {
  const era3 = REGIMENT_KINDS.slice(REGIMENT_KINDS.indexOf('skirmishers'));
  let [modern, battles, empty] = [0, 0, 0];
  for (const map of MAP_NAMES) {
    modern += [...said(run(map), 'army/enlisted'), ...said(run(map), 'army/upgraded')].filter((d) => era3.includes(d.kind)).length;
    // Боёв в одной партии мало, доля скачет: по три партии на карту.
    for (const { game, events } of [1, 2, 3].flatMap((seed) => run(map, bot, seed))) {
      const owner = new Map((game.state.modules.army as { regiments: { id: string; owner: string }[] }).regiments.map((r) => [r.id, r.owner]));
      for (const { data } of events.filter((e) => e.type === 'army/battle') as { data: any }[]) {
        if (!(SIX as readonly string[]).includes(data.defender)) continue;
        battles++;
        // Новобранец этого хода в состоянии до хода ещё не записан: он тоже защитник.
        if (data.losses.every((l: { regiment: string }) => owner.get(l.regiment) === data.attacker)) empty++;
      }
    }
  }
  assert.ok(modern > 0, 'полки эпохи 3');
  // На учебных островах боевые корабли топят раньше, чем бот дорастает до больших; корабли эпохи — в настоящей партии.
  const built = [3, 4].flatMap((n) => {
    const kinds: string[] = [];
    const cast = planned(SIX, n);
    play(realGame(worldOf('real', n)!), (power) => (g, p) => bot(g, p, cast[power]), 150, (events) => kinds.push(...events.filter((e) => e.type === 'navy/built').map((e) => (e.data as { kind: string }).kind)));
    return kinds;
  });
  assert.ok(built.some((kind) => ['galleon', 'frigate', 'shipOfTheLine'].includes(kind)), 'галеон, фрегат или линейный');
  assert.ok(battles > 0 && empty * 2 < battles, `без защитников ${empty} из ${battles}`);
  assert.ok(MAP_NAMES.some((map) => said(run(map), 'army/captured').length > 0));
});
