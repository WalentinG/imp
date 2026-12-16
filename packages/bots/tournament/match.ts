// Один номер партии: турнир двух версий (Ъ32) и замер мест.
import { byCountry, type Bot } from '../src/index.ts';
import { DEALS, ROUND } from './deal.ts';
import { SIX, seated, type MapName } from './maps.ts';
import { TURNS, play } from './play.ts';

/** Итог 20 раздач одного номера. Партии без победы — отдельно (Ъ34). */
export interface Match {
  readonly map: MapName;
  readonly seed: number;
  /** Победы нового бота и прежнего. */
  readonly won: number;
  readonly lost: number;
  readonly none: number;
}

/** Ъ33: обе версии играют одну и ту же партию карты, без событий и форы; характеры у сторон одни и те же, «по стране». Версии 1 и 2 характеров не знают. */
export function match(map: MapName, seed: number, fresh: Bot, old: Bot, turns = TURNS): Match {
  const characters = byCountry(SIX);
  const winners = DEALS.map((mine) => {
    const { winner } = play(seated(map, seed), (power) => (game, p) => (mine.includes(power) ? fresh : old)(game, p, characters[power]), turns);
    return winner && (mine.includes(winner) ? 'won' : 'lost');
  });
  const count = (what: string | null): number => winners.filter((w) => w === what).length;
  return { map, seed, won: count('won'), lost: count('lost'), none: count(null) };
}

/** Итог шести расстановок одного номера: победы по месту, с запада на восток, и по номеру в списке держав. */
export interface Seats {
  readonly map: MapName;
  readonly seed: number;
  readonly places: readonly number[];
  readonly powers: readonly number[];
  readonly none: number;
}

export function seats(map: MapName, seed: number, bot: Bot, turns = TURNS): Seats {
  const places = SIX.map(() => 0);
  const powers = SIX.map(() => 0);
  let none = 0;
  for (const row of ROUND) {
    const { winner } = play(seated(map, seed, row), () => bot, turns);
    if (!winner) none++;
    else {
      places[row.indexOf(winner)]!++;
      powers[SIX.findIndex((p) => p === winner)]!++;
    }
  }
  return { map, seed, places, powers, none };
}
