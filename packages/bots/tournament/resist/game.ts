// Одна партия мерки «сопротивление»: настоящая партия мира, шесть ботов с планами этой партии; числа держав к ходам MARKS и счёт войны, победы, эндшпиля.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import type { World } from '@imp/worlds';
import { planned, type Bot } from '../../src/index.ts';
import { civ, dip, eatersOf, isMerchant, minorsOf, pol, powersOf, regimentsOf, shelf, shipsOf, tec, workersOf } from '../../src/bot/parts.ts';
import { foodIncome } from '../../src/bot/works.ts';
import { realGame } from '../fair/game.ts';
import { play } from '../play.ts';
import { FOES, flips, idleWar, leadOf, onLand, stalled, type Foe, type Lead } from './count.ts';

export const MARKS = [30, 60, 100, 150, 200] as const;
export const LEADS = [60, 100] as const;
export const MINORS = [100, 150, 200] as const;
/** События моря, которые считает мерка. */
export const SEA = ['navy/battle', 'navy/caught', 'navy/raided', 'navy/landing'] as const;
export const FIELDS = ['regiments', 'workers', 'known', 'merchants', 'warships', 'held', 'money', 'food', 'eaters', 'starved', 'roads', 'rails'] as const;
/** Числа одной державы в начале хода; `starved` — умерло от голода с начала партии. */
export type Mark = Record<(typeof FIELDS)[number], number>;
/** Ходов войны и из них без атаки. */
export interface Idle { turns: number; idle: number }

export interface Line {
  readonly world: number;
  readonly winner: PowerId | null;
  readonly turns: number;
  /** Областей для победы. */
  readonly need: number;
  /** Ход → числа держав, что ещё играют. */
  readonly marks: Readonly<Record<number, readonly Mark[]>>;
  readonly war: Readonly<Record<Foe | 'any', Idle>>;
  /** Ходов застоя лидера и областей, что ходят по рукам. */
  readonly stall: number;
  readonly flips: number;
  /** Ход, с которого держав не больше четырёх и трёх. */
  readonly four: number | null;
  readonly three: number | null;
  /** Малых стран живо: по ходам и в конце (`end`). */
  readonly minors: Readonly<Record<string, number>>;
  readonly lead: Readonly<Record<number, Lead>>;
  /** Море за партию: бои флотов, пойманные грузы, обстрелы у порта, состоявшиеся высадки. В записях до 31.12.2026 поля нет. */
  readonly sea?: Readonly<Record<(typeof SEA)[number], number>>;
}

function markOf(game: Game, power: PowerId, starved: number): Mark {
  const ships = shipsOf(game, power);
  const own = (cell: number): string | null | undefined => pol(game).owners[game.board.cells[cell]!.province];
  return {
    regiments: regimentsOf(game, power).length, workers: workersOf(game, power), known: tec(game)[power]!.known.length,
    merchants: ships.filter(isMerchant).length, warships: ships.filter((s) => !isMerchant(s)).length,
    held: provincesHeld(game.state.settings, pol(game), power), money: shelf(game, power).money, food: foodIncome(game, power), eaters: eatersOf(game, power), starved,
    roads: onLand(civ(game).roads, own, power), rails: onLand(civ(game).rails, own, power),
  };
}

export function resist(world: World, bot: Bot, turns: number): Line {
  const start = realGame(world);
  const { powers } = start.state.settings;
  const cast = planned(powersOf(start), world.report.world);
  const marks: Record<number, Mark[]> = {};
  const war: Record<Foe | 'any', Idle> = { any: { turns: 0, idle: 0 }, powers: { turns: 0, idle: 0 }, minors: { turns: 0, idle: 0 } };
  const [minors, lead]: [Record<string, number>, Record<number, Lead>] = [{}, {}];
  const starved = new Map(powers.map((p) => [p, 0]));
  const [most, taken]: [number[], number[]] = [[], []];
  const sea = Object.fromEntries(SEA.map((type) => [type, 0])) as Record<(typeof SEA)[number], number>;
  let four: number | null = null;
  let three: number | null = null;
  const watch = (events: readonly GameEvent[], before: Game): void => {
    const { turn, settings } = before.state;
    const alive = powersOf(before);
    const held = alive.map((p) => [p, provincesHeld(settings, pol(before), p)] as const);
    if ((MARKS as readonly number[]).includes(turn)) marks[turn] = alive.map((p) => markOf(before, p, starved.get(p)!));
    if ((LEADS as readonly number[]).includes(turn)) lead[turn] = leadOf(held, dip(before).wars);
    if ((MINORS as readonly number[]).includes(turn)) minors[turn] = minorsOf(before).length;
    if (alive.length <= 4) four ??= turn;
    if (alive.length <= 3) three ??= turn;
    most.push(Math.max(0, ...held.map(([, n]) => n)));
    for (const power of alive) {
      const idle = idleWar(dip(before).wars, events, power, powers, pol(before).owners);
      for (const key of ['any', ...FOES] as const) if (key in idle) [war[key].turns, war[key].idle] = [war[key].turns + 1, war[key].idle + (idle[key] ? 1 : 0)];
    }
    for (const { type, data } of events) {
      const d = data as { power?: PowerId; province?: number; reason?: string; died?: number };
      if (type === 'politics/captured') taken.push(d.province!);
      if (type in sea && (type !== 'navy/landing' || (data as { landed?: boolean }).landed)) sea[type as (typeof SEA)[number]]++;
      const dead = type === 'army/died' && d.reason === 'голод' ? 1 : type === 'industry/fed' ? (d.died ?? 0) : 0;
      if (dead && starved.has(d.power!)) starved.set(d.power!, starved.get(d.power!)! + dead);
    }
  };
  const { game, winner, turns: played } = play(start, (power) => (g, p) => bot(g, p, cast[power]), turns, watch);
  return { world: world.report.world, winner, turns: played, need: provincesToWin(game.board, game.state.settings), marks, war, stall: stalled(most), flips: flips(taken), four, three, minors: { ...minors, end: minorsOf(game).length }, lead, sea };
}
