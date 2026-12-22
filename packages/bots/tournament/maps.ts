// Три карты турнира (Ъ36) — те же, на которых играют тестовые боты правил, — и карта с Новым Светом для замера баланса (10д). Места на карте можно раздать державам иначе.
import { createGame, type Game, type PowerId } from '@imp/rules';
import { START_STOCK } from '@imp/rules/content';
import { border } from '../../rules/test/border.ts';
import { islands } from '../../rules/test/islands.ts';
import { neighbours } from '../../rules/test/neighbours.ts';
import { newWorld } from '../../rules/test/newWorld.ts';
import { SIX } from '../../rules/test/six.ts';
import { trialStock } from './trial.ts';

export { SIX };

/** Суша, острова, договоры и Новый Свет. */
export const MAPS = { border, islands, neighbours, newWorld } as const satisfies Record<string, (seed: number) => Game>;
export type MapName = keyof typeof MAPS;
/** Карты приёмки (Ъ36): Новый Свет версиям бота не судья, его зовут по имени. */
export const MAP_NAMES: readonly MapName[] = ['border', 'islands', 'neighbours'];

/** Партия на карте; `seats[i]` — кто сидит на месте i, с запада на восток. Порядок в списке держав от мест не зависит. */
export function seated(map: MapName, seed: number, seats: readonly PowerId[] = SIX): Game {
  const game = MAPS[map](seed);
  if (seats === SIX && !trialStock) return game;
  const modules = game.state.settings.modules as { politics: { powers: Record<PowerId, unknown> } };
  const { powers } = modules.politics;
  return createGame(game.grid, { powers: SIX, modules: { ...modules, ...(trialStock && { stock: { start: { ...START_STOCK, ...trialStock } } }), politics: { ...modules.politics, powers: Object.fromEntries(seats.map((power, i) => [power, powers[SIX[i]!]])) } } }, seed);
}
