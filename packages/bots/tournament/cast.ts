// Замер характеров (приёмка 10в): шесть ботов с характерами, шесть расстановок по кругу на номер.
import type { GameEvent, PowerId } from '@imp/rules';
import type { NavyState } from '@imp/rules/modules/navy';
import { newWorld, provincesHeld, type Annexed, type PoliticsState } from '@imp/rules/modules/politics';
import type { Captured } from '@imp/rules/modules/army';
import { SHIPS } from '@imp/rules/content';
import { byCountry, type Bot, type Character } from '../src/index.ts';
import { ROUND } from './deal.ts';
import { SIX, seated, type MapName } from './maps.ts';
import { TURNS, play } from './play.ts';

/** Чем победил (10д, раздел 6 «Принципов баланса»): `colonies` — к победе у него есть колония или область Нового Света; иначе — как досталось большинство новых областей. */
export const PATHS = ['peace', 'war', 'colonies'] as const;
export type Path = (typeof PATHS)[number];

/** Партия глазами замера: по державам в порядке списка. */
export interface Cast {
  readonly winner: PowerId | null;
  readonly turns: number;
  /** Место победителя с запада на восток и его путь. */
  readonly place: number | null;
  readonly path: Path | null;
  /** Области Старого Света к концу партии: мера силы и там, где победы не было. */
  readonly held: readonly number[];
  /** Племена-колонии по державам к концу партии. */
  readonly colonies: readonly number[];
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
  const won = new Map<number, Path>();
  const look = (events: readonly GameEvent[], before: { state: { turn: number; modules: object } }): void => {
    for (const { type, data } of events) {
      if (type === 'army/captured') won.set((data as Captured).province, 'war');
      if (type === 'politics/annexed') for (const p of (data as Annexed).provinces) won.set(p, 'peace');
      const { power, reason } = data as { power: PowerId; reason?: string };
      const i = SIX.findIndex((p) => p === power);
      if (type === 'diplomacy/war' && reason === 'own' && i >= 0) wars[i] ??= before.state.turn;
    }
    const { ships } = (before.state.modules as { navy: NavyState }).navy;
    SIX.forEach((p, i) => (raiders[i] = Math.max(raiders[i]!, ships.filter((s) => s.owner === p && SHIPS[s.kind].class !== 'merchant').length)));
  };
  const { game, winner, turns: last } = play(seated(map, seed, seats), (power) => (game, p) => bot(game, p, characters[power]), turns, look);
  const politics = (game.state.modules as unknown as { politics: PoliticsState }).politics;
  const { owners, colonies } = politics;
  const overseas = newWorld(game.state.settings);
  const path = (): Path => {
    const mine = Object.keys(owners).map(Number).filter((p) => owners[p] === winner);
    const by = (how: Path): number => mine.filter((p) => won.get(p) === how).length;
    return Object.values(colonies).includes(winner!) || mine.some((p) => overseas.has(p)) ? 'colonies' : by('peace') > by('war') ? 'peace' : 'war';
  };
  return { winner, turns: last, place: winner === null ? null : seats.indexOf(winner), path: winner === null ? null : path(), held: SIX.map((p) => provincesHeld(game.state.settings, politics, p)), colonies: SIX.map((p) => Object.values(colonies).filter((h) => h === p).length), wars, raiders };
}

export const casts = (map: MapName, seed: number, bot: Bot, turns = TURNS): Casts => ({ map, seed, games: ROUND.map((row) => cast(map, seed, row, bot, turns)) });
