// Конец партии для игрока: победа, чужая победа, падение, присоединение, сдача. DOM нет.
import type { GameEvent } from '@imp/rules';
import { playing, provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { politics, type Party } from './party.ts';
import { powerName } from './words.ts';

export interface Ending {
  readonly kind: 'won' | 'lost' | 'fallen' | 'united' | 'resigned';
  readonly text: string;
}

const dataOf = (events: readonly GameEvent[], type: string, fits: (data: Record<string, unknown>) => boolean): Record<string, unknown> | undefined =>
  events.filter((e) => e.type === type).map((e) => e.data as Record<string, unknown>).find(fits);

/**
 * Чем кончилась партия для игрока или null, если она идёт. Решают сдача, `winner` и `playing`;
 * события последнего хода только добавляют подробности: кто взял столицу, к кому присоединились.
 */
export function endingOf({ game, me, events, resigned }: Party): Ending | null {
  const state = politics(game);
  const { settings } = game.state;
  const score = (power: string): string => `областей ${provincesHeld(settings, state, power)} из ${provincesToWin(game.board, settings)} нужных`;
  if (resigned) return { kind: 'resigned', text: `Вы сдались. Партия окончена: у вас ${score(me)}.` };
  if (state.winner === me) return { kind: 'won', text: `Победа! У вас ${score(me)}.` };
  if (!playing(game.board, settings, state).includes(me)) {
    const union = dataOf(events, 'politics/annexed', (d) => d.minor === me && d.union === true);
    if (union) return { kind: 'united', text: `Ваша держава присоединилась к другой: ${powerName(String(union.power))}. Партия окончена.` };
    const fall = dataOf(events, 'politics/fallen', (d) => d.country === me);
    return { kind: 'fallen', text: `Ваша держава пала${fall ? `: столицу взяла ${powerName(String(fall.power))}` : ''}. Партия окончена.` };
  }
  if (state.winner) return { kind: 'lost', text: `Победила ${powerName(state.winner)}: ${score(state.winner)}. Партия окончена.` };
  return null;
}
