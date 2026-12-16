// Колонизатор против воина («Свод правил — новый свет», часть 9д): партии трое на трое на карте rules/test/newWorld.ts.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import type { Captured } from '@imp/rules/modules/army';
import { newWorld as overseas } from '@imp/rules/modules/politics';
import type { Riches } from '@imp/rules/modules/transport';
import { taken } from '../../rules/test/journalSea.ts';
import { newWorld } from '../../rules/test/newWorld.ts';
import { colonist, warrior } from '../src/index.ts';
import { DEALS } from './deal.ts';
import { SIX } from './maps.ts';
import { play, type Played } from './play.ts';

/** Столько партий в замере и столько ходов в партии. */
export const GAMES = 24;
export const TURNS = 200;

/** За кого играет колонизатор в партии `n`. Партии идут парами на одном номере карты: во второй роли меняются местами. */
export function colonists(n: number): readonly PowerId[] {
  const deal = DEALS[(seedOf(n) - 1) % (DEALS.length / 2)]!;
  return n % 2 ? deal : SIX.filter((p) => !deal.includes(p));
}
export const seedOf = (n: number): number => Math.ceil(n / 2);

/** Чем кончилась партия и что в ней было из приёмки. */
export interface Duel {
  readonly n: number;
  readonly won: 'colonist' | 'warrior' | null;
  readonly winner: PowerId | null;
  readonly turns: number;
  /** Племён стало колониями, клеток куплено, долларов за богатства колонизаторов, областей племён взято с моря. */
  readonly colonies: number;
  readonly bought: number;
  readonly riches: number;
  readonly raided: number;
}

type Watch = (events: readonly GameEvent[], before: Game) => void;

/** Области, взятые у племён с моря. */
export const raids = (events: readonly GameEvent[], before: Game): Captured[] => taken(events, before).filter((c) => c.from !== null && overseas(before.state.settings).has(c.province) && !SIX.some((p) => p === c.from));

/** Партия `n`; `pass` — что сделать с ней перед каждым ходом (сохранить и загрузить). */
export function duel(n: number, watch?: Watch, turns = TURNS, pass?: (game: Game) => Game): Duel & { readonly played: Played } {
  const mine = colonists(n);
  const sum = { colonies: 0, bought: 0, riches: 0, raided: 0 };
  const played = play(
    newWorld(seedOf(n)),
    (power) => (mine.includes(power) ? colonist : warrior),
    turns,
    (events, before) => {
      for (const { type, data } of events) {
        if (type === 'politics/colonized') sum.colonies++;
        if (type === 'civilians/bought') sum.bought++;
        if (type === 'transport/riches' && mine.includes((data as Riches).power)) sum.riches += (data as Riches).money;
      }
      sum.raided += raids(events, before).length;
      watch?.(events, before);
    },
    pass,
  );
  const winner = played.winner;
  return { n, won: winner === null ? null : mine.includes(winner) ? 'colonist' : 'warrior', winner, turns: played.turns, ...sum, played };
}

/** Вопрос 2 раздела 10: победитель есть хотя бы в половине партий, и колонизатору из них досталось 35–65%. */
export function balanced(duels: readonly Pick<Duel, 'won'>[]): boolean {
  const won = duels.filter((d) => d.won);
  const share = won.filter((d) => d.won === 'colonist').length / won.length;
  return won.length >= duels.length / 2 && share >= 0.35 && share <= 0.65;
}
