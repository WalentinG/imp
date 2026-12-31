// Чтение журнала партии человека: файл из меню игры («Скачать журнал»), пишет его `packages/app/src/journal.ts`.
import { gunzipSync } from 'node:zlib';
import { loadGame, type Game, type GameEvent, type Order, type PowerId } from '@imp/rules';

export interface Turn {
  readonly turn: number;
  readonly state: Game['state'];
  /** Приказы человека и всех соперников, как они ушли в движок. */
  readonly mine: readonly Order[];
  readonly rivals: readonly Order[];
  readonly events: readonly GameEvent[];
}

export interface Journal {
  readonly name: string;
  readonly at: string;
  readonly me: PowerId;
  readonly world: number;
  readonly save: Readonly<Record<string, unknown>>;
  readonly turns: readonly Turn[];
  /** Где партия стояла при скачивании; есть только у открытой партии. */
  readonly now?: { readonly turn: number; readonly state: Game['state']; readonly ending: string | null };
}

/** Все партии файла: сжатого или уже распакованного. */
export function readJournals(file: Uint8Array): Journal[] {
  const text = (file[0] === 0x1f && file[1] === 0x8b ? gunzipSync(file) : Buffer.from(file)).toString('utf8');
  const found = new Map<string, { -readonly [K in keyof Journal]: Journal[K] } & { turns: Turn[] }>();
  for (const row of text.split('\n').filter(Boolean)) {
    const { line, journal, ...rest } = JSON.parse(row);
    if (line === 'head') found.set(journal, { name: journal, ...rest, turns: [] });
    const party = found.get(journal);
    if (!party) throw new Error(`Строка ${line} без начала партии ${journal}`);
    if (line === 'turn') party.turns.push(rest);
    if (line === 'now') party.now = rest;
  }
  return [...found.values()];
}

/** Партия в начале хода; бросает, если журнал записан другой версией сохранения. */
export const gameAt = ({ save }: Journal, { state }: { readonly state: Game['state'] }): Game => loadGame(JSON.stringify({ ...save, state }));
