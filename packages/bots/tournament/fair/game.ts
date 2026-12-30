// Турнир «Честной карты» (Ь27, Ь28, Ь49): шесть партий на одном мире, державы по кругу проходят все места.
// Место — земля страны на карте: её зовут именем страны, для которой она сделана, кто бы на ней ни сидел.
import { isDeepStrictEqual } from 'node:util';
import { createGame, type Game, type PowerId } from '@imp/rules';
import { START_STOCK } from '@imp/rules/content';
import { provincesHeld, type PoliticsState } from '@imp/rules/modules/politics';
import { kitExtras, makeSkewed, makeWorld, type World } from '@imp/worlds';
import { CHARACTERS, byCountry, shuffled, type Bot, type Character } from '../../src/index.ts';
import { ROUND } from '../deal.ts';
import { SIX } from '../maps.ts';
import { TURNS, play } from '../play.ts';
import { trialStock } from '../trial.ts';

/** `even` и `skewed` — две выборки Ь27 одинаковыми ботами; `mixed` — ровные миры с характерами вперемешку (Ь49);
 *  `kits` — ровные миры одинаковыми ботами, набор едет за именем (Ь41); `party` — то же с характером своей страны;
 *  `real` — одна партия на мир, ровно та, что получит игрок: каждый на своей земле, с набором, характером и доплатой Ь26. */
export const SAMPLES = ['even', 'skewed', 'mixed', 'kits', 'party', 'real'] as const;
export type Sample = (typeof SAMPLES)[number];

/** Одна партия глазами мест: всё по порядку SIX — это земля Англии, земля Франции и так далее. */
export interface FairGame {
  /** Чья земля победила; null — победы не было. */
  readonly place: number | null;
  /** Кто сидел на местах. */
  readonly seats?: readonly PowerId[];
  readonly turns: number;
  /** Области к концу партии: мера силы и там, где победы не было. */
  readonly held: readonly number[];
  /** Ь49: имя характера на каждом месте; null — характеры выключены. */
  readonly characters: readonly string[] | null;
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
type Start = { readonly start?: object };

/** Ь28: партия, где на месте i сидит `seats[i]`. Список держав, местность, руда и номер партии прежние, старт у всех равный — основа Ь37 без доплаты Ь26;
 *  наборы Ь38 — только с `kits`; пробный склад `--try stock` — у всех. */
export function seatedAt({ grid, options, seed }: World, seats: readonly PowerId[], kits = false): Game {
  const { politics, trade, transport, stock, army } = options.modules as { politics: { powers: Powers }; trade: unknown; transport?: object; stock?: Start; army?: Start };
  const given: Record<string, object> = kits ? kitExtras({}) : {};
  const powers = Object.fromEntries(seats.map((power, place) => [power, politics.powers[SIX[place]!]]));
  return createGame(grid, { ...options, powers: SIX, modules: { trade, ...(transport && { transport }), ...given, stock: { ...given.stock, start: { ...(stock?.start ?? START_STOCK), ...trialStock } }, army: { ...given.army, ...(army?.start && { start: army.start }) }, politics: { ...politics, powers } } }, seed);
}

/** Партия игрока: мир идёт в `createGame` без правки, как в `begin` экрана; уровень обычный — форы нет. Склад меняет только проба `--try stock`: она ложится на общую основу. */
export function realGame({ grid, options, seed }: World): Game {
  if (!trialStock) return createGame(grid, options, seed);
  const stock = options.modules!.stock as { start: object };
  return createGame(grid, { ...options, modules: { ...options.modules, stock: { ...stock, start: { ...stock.start, ...trialStock } } } }, seed);
}

const nameOf = (character: Character): string => Object.entries(CHARACTERS).find(([, own]) => isDeepStrictEqual(own, character))![0];

/** Шесть партий мира, а в `real` — одна. Ь49: характер едет за именем державы, а имя — по кругу, поэтому каждая земля видит все шесть характеров; какие кому, решает номер мира. */
export function fair(sample: Sample, world: World, bot: Bot, turns = TURNS): FairWorld {
  const { world: number, powers, spread } = world.report;
  const characters = sample === 'mixed' ? shuffled(SIX, number) : sample === 'party' || sample === 'real' ? byCountry(SIX) : null;
  const kits = sample === 'kits' || sample === 'party';
  const games = (sample === 'real' ? [SIX] : ROUND).map((seats): FairGame => {
    const { game, winner, turns: last } = play(sample === 'real' ? realGame(world) : seatedAt(world, seats, kits), (power) => (g, p) => bot(g, p, characters?.[power]), turns);
    const { politics } = game.state.modules as unknown as { politics: PoliticsState };
    return {
      place: winner === null ? null : seats.indexOf(winner),
      seats,
      turns: last,
      held: seats.map((p) => provincesHeld(game.state.settings, politics, p)),
      characters: characters && seats.map((p) => nameOf(characters[p]!)),
    };
  });
  return { sample, world: number, spread, prices: SIX.map((p) => powers[p]!.total), games };
}
