// Замер уровней сложности (приёмка 10г): на месте человека тот же бот, остальные пятеро — боты.
import { createGame, type Game, type PowerId } from '@imp/rules';
import { LEVEL_NAMES, atLevel, byCountry, type Bot, type Level, type LevelsByItem } from '../src/index.ts';
import { ROUND } from './deal.ts';
import { SIX, seated, type MapName } from './maps.ts';
import { TURNS, play } from './play.ts';

/** Партия карты на уровне: `human` — держава человека. */
export function leveled(game: Game, human: PowerId, level: Level, items?: LevelsByItem): Game {
  const { powers, startYear, modules } = game.state.settings;
  return createGame(game.grid, atLevel({ powers, startYear, modules }, [human], level, items), game.state.seed);
}

/** Итог одного номера: на каждом уровне шесть партий, человек по разу за каждую державу. */
export interface Rungs {
  readonly map: MapName;
  readonly seed: number;
  /** Победы человека, победы ботов, партии без победы. */
  readonly levels: Readonly<Record<Level, { readonly won: number; readonly lost: number; readonly none: number }>>;
}

/** Номер, места и характеры на всех уровнях одни и те же; места от номера к номеру сдвигаются по кругу. */
export function rungs(map: MapName, seed: number, bot: Bot, turns = TURNS): Rungs {
  const characters = byCountry(SIX);
  const table = seated(map, seed, ROUND[seed % ROUND.length]!);
  const at = (level: Level): { won: number; lost: number; none: number } => {
    const winners = SIX.map((human) => ({ human, winner: play(leveled(table, human, level), () => (game, p) => bot(game, p, characters[p]), turns).winner }));
    const won = winners.filter((g) => g.winner === g.human).length;
    const none = winners.filter((g) => !g.winner).length;
    return { won, lost: SIX.length - won - none, none };
  };
  return { map, seed, levels: Object.fromEntries(LEVEL_NAMES.map((level) => [level, at(level)])) as Rungs['levels'] };
}
