// Три карты турнира (Ъ36) — те же, на которых играют тестовые боты правил. Места на карте можно раздать державам иначе.
import { createGame, type Game, type PowerId } from '@imp/rules';
import { border } from '../../rules/test/border.ts';
import { islands } from '../../rules/test/islands.ts';
import { neighbours } from '../../rules/test/neighbours.ts';
import { SIX } from '../../rules/test/six.ts';

export { SIX };

/** Суша, острова, договоры. */
export const MAPS = { border, islands, neighbours } as const satisfies Record<string, (seed: number) => Game>;
export type MapName = keyof typeof MAPS;
export const MAP_NAMES = Object.keys(MAPS) as MapName[];

/** Партия на карте; `seats[i]` — кто сидит на месте i, с запада на восток. Порядок в списке держав от мест не зависит. */
export function seated(map: MapName, seed: number, seats: readonly PowerId[] = SIX): Game {
  const game = MAPS[map](seed);
  if (seats === SIX) return game;
  const modules = game.state.settings.modules as { politics: { powers: Record<PowerId, unknown> } };
  const { powers } = modules.politics;
  return createGame(game.grid, { powers: SIX, modules: { ...modules, politics: { ...modules.politics, powers: Object.fromEntries(seats.map((power, i) => [power, powers[SIX[i]!]])) } } }, seed);
}
