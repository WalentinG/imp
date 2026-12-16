// Чего игрок не знает о Новом Свете (Й5, Й6, Й14): закрытые клетки, области и племена. DOM здесь нет.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { cellAt, type CellId } from '@imp/rules/board';
import { hiddenFrom, type Discovered } from '@imp/rules/modules/civilians';
import { POLITICS, newWorld, tribesOnMap, type PoliticsSettings } from '@imp/rules/modules/politics';
import { civilians } from './cellInfo.ts';
import { seenOf } from './draft.ts';
import { isMine } from './events.ts';
import type { Party } from './party.ts';
import { powerName } from './words.ts';

export const hiddenCells = (seen: Game, me: PowerId): ReadonlySet<CellId> => hiddenFrom(seen.board, seen.state.settings, civilians(seen), me);

/**
 * Можно ли коснуться этой клетки, выбирая цель приказа. Закрытая годится, только если она подсвечена:
 * иначе ответ проверки выдал бы, море там или суша и чья это область.
 */
export function canAim(seen: Game, me: PowerId, hints: readonly { x: number; y: number }[], x: number, y: number): boolean {
  const cell = cellAt(seen.board, x, y);
  return !cell || !hiddenCells(seen, me).has(cell.id) || hints.some((h) => h.x === x && h.y === y);
}

export interface Knowledge {
  /** Имя страны; племя, о котором игрок в этот ход ещё не знал, не называется. */
  name(id: string): string;
  /** Чужое событие о земле или племени, которых игрок в этот ход ещё не открыл. */
  secret(event: GameEvent): boolean;
}

/** Что игрок знал, когда шёл последний ход: открытое в конце этого хода ещё не в счёт. */
export function knowledge(party: Party): Knowledge {
  const { me } = party;
  const { board, state } = seenOf(party);
  const hidden = new Set(hiddenCells(seenOf(party), me));
  for (const { type, data } of party.events) if (type === 'civilians/discovered' && (data as Discovered).power === me) for (const cell of (data as Discovered).cells) hidden.add(cell);
  const overseas = newWorld(state.settings);
  const open = (province: number): boolean => !overseas.has(province) || board.provinces.get(province)!.cells.some((cell) => !hidden.has(cell));
  const { tribes = {} } = (state.settings.modules[POLITICS] ?? {}) as PoliticsSettings;
  const stranger = (id: unknown): boolean => tribesOnMap(state.settings).includes(String(id)) && !tribes[String(id)]!.provinces.some(open);
  return {
    name: (id) => (stranger(id) ? 'неизвестное племя' : powerName(id)),
    secret(event) {
      if (isMine(event, me)) return false;
      const d = (event.data ?? {}) as Record<string, unknown>;
      return (typeof d.province === 'number' && !open(d.province)) || [d.country, d.tribe].some(stranger);
    },
  };
}
