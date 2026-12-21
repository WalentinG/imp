// Власть над Старым Светом: сколько областей у каждой державы и сколько нужно для победы. DOM нет.
import type { PowerId } from '@imp/rules';
import { playing, provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { politics, type Party } from './party.ts';

export interface PowerStanding {
  readonly id: PowerId;
  /** Области Старого Света: их и считает победа (Я3). */
  readonly held: number;
  readonly state: 'won' | 'first' | 'fallen' | null;
}

export interface Standing {
  readonly needed: number;
  readonly powers: readonly PowerStanding[];
}

/** Счёт всех держав партии; «впереди» — одна держава с наибольшим числом областей, пока нет победителя. */
export function standing({ game }: Party): Standing {
  const { settings } = game.state;
  const state = politics(game);
  const alive = new Set(playing(game.board, settings, state));
  const counts = settings.powers.map((id) => ({ id, held: alive.has(id) ? provincesHeld(settings, state, id) : 0 }));
  const top = Math.max(...counts.map((c) => c.held));
  const leader = counts.filter((c) => c.held === top).length === 1 && top > 0 ? counts.find((c) => c.held === top)!.id : null;
  return {
    needed: provincesToWin(game.board, settings),
    powers: counts.map(({ id, held }) => ({
      id,
      held,
      state: state.winner === id ? 'won' : !alive.has(id) ? 'fallen' : !state.winner && id === leader ? 'first' : null,
    })),
  };
}
