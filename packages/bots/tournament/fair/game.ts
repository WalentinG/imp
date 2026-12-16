// Турнир «Честной карты» (Ь27, Ь28): шесть партий на одном мире, державы по кругу проходят все места.
// Место — земля страны на карте: её зовут именем страны, для которой она сделана, кто бы на ней ни сидел.
import { createGame, type Game, type PowerId } from '@imp/rules';
import { provincesHeld, type PoliticsState } from '@imp/rules/modules/politics';
import { makeSkewed, makeWorld, type World } from '@imp/worlds';
import type { Bot } from '../../src/index.ts';
import { ROUND } from '../deal.ts';
import { SIX } from '../maps.ts';
import { TURNS, play } from '../play.ts';

/** Две выборки Ь27. */
export const SAMPLES = ['even', 'skewed'] as const;
export type Sample = (typeof SAMPLES)[number];

/** Одна партия глазами мест: всё по порядку SIX — это земля Англии, земля Франции и так далее. */
export interface FairGame {
  /** Чья земля победила; null — победы не было. */
  readonly place: number | null;
  readonly turns: number;
  /** Области к концу партии: мера силы и там, где победы не было. */
  readonly held: readonly number[];
}

export interface FairWorld {
  readonly sample: Sample;
  readonly world: number;
  readonly spread: number;
  /** Цена старта каждого места. */
  readonly prices: readonly number[];
  readonly games: readonly FairGame[];
}

/** Мир выборки; null — мир с этим номером не вышел: следующий номер сыграет сам за себя, дважды один мир не берётся. */
export function worldOf(sample: Sample, n: number): World | null {
  const world = sample === 'skewed' ? makeSkewed(n) : makeWorld(n);
  return world.report.world === n ? world : null;
}

type Powers = Readonly<Record<PowerId, unknown>>;

/** Ь28: партия, где на месте i сидит `seats[i]`. Список держав, местность, руда и номер партии прежние, склад у всех равный (без Ь26). */
export function seatedAt({ grid, options, seed }: World, seats: readonly PowerId[]): Game {
  const { stock: _, politics, ...rest } = options.modules as { stock?: unknown; politics: { powers: Powers } };
  const powers = Object.fromEntries(seats.map((power, place) => [power, politics.powers[SIX[place]!]]));
  return createGame(grid, { ...options, powers: SIX, modules: { ...rest, politics: { ...politics, powers } } }, seed);
}

/** Шесть партий мира одинаковыми ботами без характеров. */
export function fair(sample: Sample, world: World, bot: Bot, turns = TURNS): FairWorld {
  const { world: number, powers, spread } = world.report;
  const games = ROUND.map((seats): FairGame => {
    const { game, winner, turns: last } = play(seatedAt(world, seats), () => (g, p) => bot(g, p), turns);
    const { politics } = game.state.modules as unknown as { politics: PoliticsState };
    return {
      place: winner === null ? null : seats.indexOf(winner),
      turns: last,
      held: seats.map((p) => provincesHeld(game.state.settings, politics, p)),
    };
  });
  return { sample, world: number, spread, prices: SIX.map((p) => powers[p]!.total), games };
}
