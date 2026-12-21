// Ход партии глазами стратегии: миры @imp/worlds, все шесть держав — боты «по стране». Ямы и выход из них, рост к ходам 30, 60 и 100, победа.
// Признаки ямы здесь свои, по событиям и числам партии, а не из решений бота: так меряются и бот до правки, и бот после.
import { createGame, type Game, type GameEvent, type PowerId } from '@imp/rules';
import type { Bot } from '../src/index.ts';
import { provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { makeWorld } from '@imp/worlds';
import { byCountry } from '../src/index.ts';
import { doomed } from '../src/bot/empire.ts';
import { civ, eatersOf, pol, powersOf, regimentsOf, shelf, workersOf } from '../src/bot/parts.ts';
import { foodIncome } from '../src/bot/works.ts';
import { play } from './play.ts';

export const SIGNS = ['голод', 'казна', 'земля', 'столица'] as const;
export type Sign = (typeof SIGNS)[number];
/** Признак держится столько ходов — это яма; столько ходов без признаков — вышел. */
const DEEP = 3;
const CLEAR = 5;
/** Потеря области видна столько ходов. */
const LOSS = 5;
export const MARKS = [30, 60, 100] as const;

export interface Pit {
  readonly from: number;
  /** Последний ход с признаком. */
  readonly to: number;
  readonly end: 'вышел' | 'пал' | 'конец партии';
  readonly signs: readonly Sign[];
}
/** Числа державы в начале хода. */
export interface Point { readonly turn: number; readonly regiments: number; readonly workers: number; readonly levels: number; readonly held: number; readonly money: number; readonly food: number; readonly eaters: number }
export interface Run {
  readonly power: PowerId;
  readonly pits: readonly Pit[];
  readonly points: readonly Point[];
  /** Ход первого своего полка сверх стартовых, первой своей войны, падения. */
  readonly first: number | null;
  readonly war: number | null;
  readonly fell: number | null;
  readonly captured: number;
  readonly lost: number;
  readonly starved: number;
}
export interface Course { readonly world: number; readonly winner: PowerId | null; readonly turns: number; readonly need: number; readonly runs: readonly Run[] }

/** Полосы признаков: короче DEEP не в счёт, перерыв короче CLEAR полосу не рвёт. */
export function pitsOf(signs: readonly (readonly Sign[])[], fell: boolean): Pit[] {
  const pits: Pit[] = [];
  let [from, to, bad] = [0, 0, 0];
  let seen = new Set<Sign>();
  const close = (end: Pit['end']): void => {
    if (from && bad >= DEEP) pits.push({ from, to, end, signs: SIGNS.filter((s) => seen.has(s)) });
    [from, to, bad, seen] = [0, 0, 0, new Set()];
  };
  signs.forEach((list, i) => {
    if (from && i + 1 - to > CLEAR) close('вышел');
    if (!list.length) return;
    from ||= i + 1;
    to = i + 1;
    bad++;
    for (const s of list) seen.add(s);
  });
  close(fell ? 'пал' : 'конец партии');
  return pits;
}

export function course(number: number, bots: (power: PowerId) => Bot, turns = 250): Course {
  const { grid, options, seed, report } = makeWorld(number);
  const start = createGame(grid, options, seed);
  const { powers } = start.state.settings;
  const cast = byCountry(powers);
  const rows = new Map(powers.map((power) => [power, { power, signs: [] as Sign[][], points: [] as Point[], first: null as number | null, war: null as number | null, fell: null as number | null, captured: 0, lost: 0, starved: 0, robbed: -Infinity, hungry: false }]));
  const watch = (events: readonly GameEvent[], before: Game): void => {
    const { turn } = before.state;
    for (const row of rows.values()) row.hungry = false;
    for (const { type, data } of events) {
      const d = data as { power?: PowerId; from?: string; reason?: string; country?: string; died?: number };
      const row = d.power ? rows.get(d.power) : undefined;
      if (type === 'politics/captured') {
        if (row) row.captured++;
        const loser = rows.get(d.from ?? '');
        if (loser) [loser.lost, loser.robbed] = [loser.lost + 1, turn];
      }
      if (type === 'politics/fallen' && rows.has(d.country!)) rows.get(d.country!)!.fell = turn;
      if (row && type === 'army/enlisted') row.first ??= turn;
      if (row && type === 'diplomacy/war' && d.reason === 'own') row.war ??= turn;
      if (row && ((type === 'army/died' && d.reason === 'голод') || (type === 'industry/fed' && d.died))) [row.starved, row.hungry] = [row.starved + (d.died ?? 1), true];
    }
    for (const row of rows.values()) {
      if (!powersOf(before).includes(row.power)) continue;
      const { power } = row;
      const own = shelf(before, power);
      const [food, eaters] = [foodIncome(before, power), eatersOf(before, power)];
      const stock = own.grain + own.meat + own.fish;
      row.signs.push([
        ...(row.hungry || (stock < 3 * (eaters - food)) ? (['голод'] as const) : []),
        ...(own.money < 200 ? (['казна'] as const) : []),
        ...(turn - row.robbed < LOSS ? (['земля'] as const) : []),
        ...(doomed(before, power) ? (['столица'] as const) : []),
      ]);
      row.points.push({ turn, regiments: regimentsOf(before, power).length, workers: workersOf(before, power), levels: Object.entries(civ(before).levels).filter(([c]) => pol(before).owners[before.board.cells[Number(c)]!.province] === power).reduce((s, [, n]) => s + n, 0), held: provincesHeld(before.state.settings, pol(before), power), money: own.money, food, eaters });
    }
  };
  const { game, winner, turns: played } = play(start, (power) => (g, p) => bots(power)(g, p, cast[p]), turns, watch);
  return { world: report.world, winner, turns: played, need: provincesToWin(game.board, game.state.settings), runs: [...rows.values()].map(({ signs, robbed: _, hungry: __, ...row }) => ({ ...row, pits: pitsOf(signs, row.fell !== null) })) };
}

const mean = (list: readonly number[]): string => (list.length ? (list.reduce((a, b) => a + b, 0) / list.length).toFixed(1) : '—');
const percent = (n: number, of: number): string => `${n} из ${of} (${of ? Math.round((100 * n) / of) : 0}%)`;
const median = (list: readonly number[]): number | string => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? '—';

export function courseReport(all: readonly Course[]): string {
  const runs = all.flatMap((c) => c.runs);
  const pits = runs.flatMap((r) => r.pits);
  const out = pits.filter((p) => p.end === 'вышел');
  const won = all.filter((c) => c.winner);
  const at = (turn: number, f: (p: Point) => number): string => mean(runs.flatMap((r) => r.points.filter((p) => p.turn === turn).map(f)));
  return [
    `Партий ${all.length}, ботов ${runs.length}. С победой ${percent(won.length, all.length)}, ход победы: медиана ${median(won.map((c) => c.turns))}`,
    `Ям ${pits.length}; вышел ${percent(out.length, pits.length)}, за ходов: медиана ${median(out.map((p) => p.to - p.from + 1))}, среднее ${mean(out.map((p) => p.to - p.from + 1))}; пал ${pits.filter((p) => p.end === 'пал').length}`,
    ...SIGNS.map((s) => { const own = pits.filter((p) => p.signs.includes(s)); return `  ${s}: ям ${own.length}, вышел ${percent(own.filter((p) => p.end === 'вышел').length, own.length)}`; }),
    `Доля ходов в яме ${Math.round((100 * pits.reduce((s, p) => s + p.to - p.from + 1, 0)) / runs.reduce((s, r) => s + r.points.length, 0))}%`,
    '| К ходу | Полков | Рабочих | Уровней клеток | Областей | Приход еды | Едоков | Казна |', '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...[...MARKS, 150, 200].map((t) => `| ${t} | ${at(t, (p) => p.regiments)} | ${at(t, (p) => p.workers)} | ${at(t, (p) => p.levels)} | ${at(t, (p) => p.held)} | ${at(t, (p) => p.food)} | ${at(t, (p) => p.eaters)} | ${at(t, (p) => p.money)} |`),
    `Первый полк: медиана ${median(runs.flatMap((r) => r.first ?? []))}; первая своя война: медиана ${median(runs.flatMap((r) => r.war ?? []))}, объявили ${percent(runs.filter((r) => r.war).length, runs.length)}; пало ${runs.filter((r) => r.fell).length}; захватов на бота ${mean(runs.map((r) => r.captured))}; умерло от голода на бота ${mean(runs.map((r) => r.starved))}`,
  ].join('\n');
}
