// Одна запись партии в браузере. Хранилище передаётся снаружи, чтобы тест обходился без браузера.
import { loadParty, saveParty, type Party } from './party.ts';

export type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'imp-party';

export const keep = (shelf: Shelf, party: Party): void => shelf.setItem(KEY, saveParty(party));
export const forget = (shelf: Shelf): void => shelf.removeItem(KEY);

/** `null` — записи нет; `error` — запись есть, но не открывается, с причиной. */
export function recall(shelf: Shelf): { party: Party } | { error: string } | null {
  const text = shelf.getItem(KEY);
  if (text === null) return null;
  try {
    return { party: loadParty(text) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}
