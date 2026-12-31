// Человек против бота на тех же ходах: силы держав, какие приказы кто отдаёт, и чем кончилось бы, сядь бот в его кресло.
import { isDeepStrictEqual } from 'node:util';
import { resolveTurn, seenBy, type Game, type Order, type PowerId } from '@imp/rules';
import { provincesHeld } from '@imp/rules/modules/politics';
import { bot, planned } from '../../src/index.ts';
import { isMerchant, pol, powersOf, regimentsOf, shelf, shipsOf, tec, workersOf } from '../../src/bot/parts.ts';
import { play } from '../play.ts';
import { gameAt, type Journal, type Turn } from './read.ts';

export const FIELDS = ['held', 'regiments', 'warships', 'merchants', 'workers', 'known', 'money'] as const;
export type Force = Readonly<Record<(typeof FIELDS)[number], number>>;

export function forceOf(game: Game, power: PowerId): Force {
  const ships = shipsOf(game, power);
  return {
    held: provincesHeld(game.state.settings, pol(game), power), regiments: regimentsOf(game, power).length,
    warships: ships.filter((s) => !isMerchant(s)).length, merchants: ships.filter(isMerchant).length,
    workers: workersOf(game, power), known: tec(game)[power]!.known.length, money: shelf(game, power).money,
  };
}

/** Силы всех живых держав. */
export const forces = (game: Game): Record<PowerId, Force> => Object.fromEntries(powersOf(game).map((p) => [p, forceOf(game, p)]));

/** Что сделал бы бот на месте человека в этот ход: характер и план той же страны в том же мире. */
export const botOrders = (journal: Journal, turn: Turn): Order[] => {
  const game = gameAt(journal, turn);
  return bot(seenBy(game, journal.me), journal.me, planned(game.state.settings.powers, journal.world)[journal.me]);
};

/** Сколько приказов каждого вида: человек и бот на тех же ходах. */
export function habits(journal: Journal): Record<string, { human: number; bot: number }> {
  const table: Record<string, { human: number; bot: number }> = {};
  const add = (orders: readonly Order[], who: 'human' | 'bot'): void => orders.forEach(({ order }) => (table[order] ??= { human: 0, bot: 0 })[who]++);
  for (const turn of journal.turns) add(turn.mine, 'human'), add(botOrders(journal, turn), 'bot');
  return table;
}

/** Ходы, которые нынешние правила считают иначе, чем в партии: с них выводы о правилах уже не верны. */
export const drifted = (journal: Journal): number[] =>
  journal.turns.filter((turn, i) => {
    const next = journal.turns[i + 1] ?? journal.now;
    if (next?.turn !== turn.turn + 1) return false;
    const { game } = resolveTurn(gameAt(journal, turn), [...turn.mine, ...turn.rivals]);
    return !isDeepStrictEqual(JSON.parse(JSON.stringify(game.state)), next.state);
  }).map(({ turn }) => turn);

/** Бот садится на место человека с этого хода и играет `turns` ходов. */
export function drill(journal: Journal, from: Turn, turns: number): Game {
  const game = gameAt(journal, from);
  const cast = planned(game.state.settings.powers, journal.world);
  return play(game, (power) => (g, p) => bot(g, p, cast[power]), turns).game;
}
