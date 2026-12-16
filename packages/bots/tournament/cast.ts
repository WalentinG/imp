// Замер характеров (приёмка 10в): шесть ботов с характерами, шесть расстановок по кругу на номер.
import type { GameEvent, PowerId } from '@imp/rules';
import type { NavyState } from '@imp/rules/modules/navy';
import { SHIPS } from '@imp/rules/content';
import { byCountry, type Bot, type Character } from '../src/index.ts';
import { ROUND } from './deal.ts';
import { SIX, seated, type MapName } from './maps.ts';
import { TURNS, play } from './play.ts';

/** Партия глазами замера: по державам в порядке списка. */
export interface Cast {
  readonly winner: PowerId | null;
  readonly turns: number;
  /** Ход первой войны, которую держава объявила сама, не по вызову и не заступаясь; null — не объявляла. */
  readonly wars: readonly (number | null)[];
  /** Больше всего боевых кораблей разом. */
  readonly raiders: readonly number[];
}

/** Итог шести расстановок одного номера. */
export interface Casts {
  readonly map: MapName;
  readonly seed: number;
  readonly games: readonly Cast[];
}

export function cast(map: MapName, seed: number, seats: readonly PowerId[], bot: Bot, turns = TURNS, characters: Readonly<Record<PowerId, Character>> = byCountry(SIX)): Cast {
  const wars: (number | null)[] = SIX.map(() => null);
  const raiders = SIX.map(() => 0);
  const look = (events: readonly GameEvent[], before: { state: { turn: number; modules: object } }): void => {
    for (const { type, data } of events) {
      const { power, reason } = data as { power: PowerId; reason?: string };
      const i = SIX.findIndex((p) => p === power);
      if (type === 'diplomacy/war' && reason === 'own' && i >= 0) wars[i] ??= before.state.turn;
    }
    const { ships } = (before.state.modules as { navy: NavyState }).navy;
    SIX.forEach((p, i) => (raiders[i] = Math.max(raiders[i]!, ships.filter((s) => s.owner === p && SHIPS[s.kind].class !== 'merchant').length)));
  };
  const { winner, turns: last } = play(seated(map, seed, seats), (power) => (game, p) => bot(game, p, characters[power]), turns, look);
  return { winner, turns: last, wars, raiders };
}

export const casts = (map: MapName, seed: number, bot: Bot, turns = TURNS): Casts => ({ map, seed, games: ROUND.map((row) => cast(map, seed, row, bot, turns)) });
