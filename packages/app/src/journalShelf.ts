// Журналы в браузере: IndexedDB, потому что в localStorage столько не влезет (100 ходов — около 1,5 МБ сжатыми).
// Каждая строка сжата отдельно: gzip позволяет склеить куски подряд, и файл собирается без распаковки.
import { gzip } from './gzip.ts';

/** Сколько последних партий хранится. */
const KEPT = 5;
const LINES = 'lines';

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((yes, no) => {
    request.onsuccess = () => yes(request.result);
    request.onerror = () => no(request.error);
  });

const connect = (): Promise<IDBDatabase> => {
  const request = indexedDB.open('imp-journal', 1);
  request.onupgradeneeded = () => void request.result.createObjectStore(LINES);
  return done(request);
};

/** Ключ — [имя журнала, ход]; ход 0 — `head`. Пересчитанный ход ложится поверх прежнего. */
type Key = [journal: string, turn: number];
const whole = (journal: string): IDBKeyRange => IDBKeyRange.bound([journal, 0], [journal, Infinity]);

export interface JournalShelf {
  open(journal: string, head: string): void;
  add(journal: string, turn: number, line: string): void;
  /** Все журналы одним файлом, открытая партия последней; `now` — её последняя строка. */
  all(journal: string, now: string): Promise<Blob>;
}

export function journalShelf(): JournalShelf {
  let base: Promise<IDBDatabase> | undefined;
  const lines = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
    try {
      return (await (base ??= connect())).transaction(LINES, mode).objectStore(LINES);
    } catch {
      // Safari закрывает базу у спящей вкладки: открыть заново.
      return (await (base = connect())).transaction(LINES, mode).objectStore(LINES);
    }
  };
  // Записи идут по очереди, скачивание ждёт их. Не вышло записать — играть это не мешает.
  let last: Promise<unknown> = Promise.resolve();
  const write = (work: () => Promise<unknown>): void => void (last = last.then(work).catch((error: unknown) => console.warn('Журнал не записан:', error)));
  const put = async (key: Key, line: string): Promise<unknown> => {
    const packed = await gzip(`${line}\n`);
    return done((await lines('readwrite')).put(packed, key));
  };
  const names = async (): Promise<string[]> => {
    const heads = ((await done((await lines('readonly')).getAllKeys())) as Key[]).filter(([, turn]) => turn === 0).map(([name]) => name);
    // Имя кончается временем начала: по нему и порядок.
    return heads.sort((a, b) => a.slice(a.lastIndexOf('-')).localeCompare(b.slice(b.lastIndexOf('-'))));
  };
  return {
    open: (journal, head) => write(async () => {
      await put([journal, 0], head);
      for (const old of (await names()).slice(0, -KEPT)) await done((await lines('readwrite')).delete(whole(old)));
    }),
    add: (journal, turn, line) => write(() => put([journal, turn], line)),
    async all(journal, now) {
      await last;
      const parts: Uint8Array[] = [];
      for (const name of [...(await names()).filter((n) => n !== journal), journal]) parts.push(...((await done((await lines('readonly')).getAll(whole(name)))) as Uint8Array[]));
      return new Blob([...parts, await gzip(`${now}\n`)] as BlobPart[], { type: 'application/gzip' });
    },
  };
}

/** Отдать файл игроку. */
export function download(name: string, file: Blob): void {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
