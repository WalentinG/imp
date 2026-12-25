// Короткая подпись новости итога: что случилось и о чём или где — «Дорога построена», «Норидж». Полная строка — `turnReport.ts`. DOM нет.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { provinceName } from './places.ts';
import { word } from './words.ts';

export interface Brief {
  /** Крупно: что случилось. */
  readonly what: string;
  /** Мелко: где или кто. */
  readonly about?: string;
  /** Сколько, если событие само с числом. */
  readonly n?: number;
}

type Data = Record<string, any>; // поля события — в api его модуля
/** Вид полка или корабля из его имени: `england-arquebusiers-1`. */
const kindOf = (id: unknown): string => String(id).split('-').at(-2) ?? String(id);

/** `where` — область клетки, `good` — что на ней растёт или лежит. */
const BRIEF: Readonly<Record<string, (d: Data, where: (cell: unknown) => string, good: (cell: unknown) => string) => Brief>> = {
  'civilians/improved': (d, where, good) => ({ what: good(d.cell) ? `Улучшено: ${good(d.cell)}` : 'Клетка улучшена', about: [`уровень ${d.level}`, where(d.cell)].filter(Boolean).join(', ') }),
  'civilians/roadBuilt': (d, where) => ({ what: 'Дорога построена', about: where(d.from) }),
  'civilians/railBuilt': (d, where) => ({ what: 'Рельсы проложены', about: where(d.from) }),
  'civilians/townUpgraded': (d, where) => ({ what: 'Город улучшен', about: where(d.cell) }),
  'civilians/disbanded': (d) => ({ what: 'Отряд распущен', about: word('unit', kindOf(d.unit)) }),
  'civilians/portBuilt': (d, where) => ({ what: 'Порт построен', about: where(d.cell) }),
  'civilians/fortBuilt': (d, where) => ({ what: 'Форт построен', about: [`уровень ${d.level}`, where(d.cell)].filter(Boolean).join(', ') }),
  'civilians/surveyed': (d, where) => ({ what: d.found ? `Найдено: ${word('good', d.found)}` : 'Разведка: руды нет', about: where(d.cell) }),
  'civilians/bought': (d, where) => ({ what: 'Земля куплена', about: where(d.cell) }),
  'civilians/hired': (d) => ({ what: `Нанят ${word('unit', d.kind)}` }),
  'army/enlisted': (d) => ({ what: 'Новый полк', about: word('regiment', d.kind) }),
  'army/disbanded': (d) => ({ what: 'Полк распущен', about: word('regiment', kindOf(d.regiment)) }),
  'navy/built': (d) => ({ what: 'Новый корабль', about: word('ship', d.kind) }),
  'navy/disbanded': (d) => ({ what: 'Корабль распущен', about: word('ship', kindOf(d.ship)) }),
  'industry/recruited': (d) => ({ what: 'Новый крестьянин', n: d.count }),
  'industry/trained': (d) => ({ what: `Новый ${word('worker', d.level)}`, n: d.count }),
};

/** Подпись события; у прочих событий её нет. */
export function briefOf({ type, data }: GameEvent, seen: Game, me: PowerId): Brief | undefined {
  const cellOf = (id: unknown) => seen.board.cells[Number(id)];
  const where = (id: unknown): string => {
    const cell = cellOf(id);
    const name = cell ? provinceName(seen, me, cell.province) : '';
    return name.startsWith('№') ? '' : name;
  };
  const good = (id: unknown): string => {
    const cell = cellOf(id);
    const { surveys } = seen.state.modules[CIVILIANS] as CiviliansState;
    const found = cell?.terrain?.needsSurvey ? surveys[me]?.[cell.id] : cell?.terrain?.resource;
    return found ? word('good', found) : '';
  };
  return BRIEF[type]?.((data ?? {}) as Data, where, good);
}

export interface NewsGroup<T> extends Brief {
  readonly n: number;
  readonly lines: readonly T[];
}

/** Одинаковые новости — одной строкой с числом; места — через запятую. */
export function grouped<T extends { readonly sign?: string; readonly brief?: Brief }>(lines: readonly T[]): NewsGroup<T>[] {
  const groups = new Map<string, NewsGroup<T>>();
  for (const line of lines) {
    if (!line.brief) continue;
    const { what, about = '', n = 1 } = line.brief;
    const key = `${line.sign} ${what}`;
    const old = groups.get(key);
    const places = [...new Set([...(old?.about ? old.about.split('; ') : []), about].filter(Boolean))];
    groups.set(key, { what, about: places.join('; '), n: (old?.n ?? 0) + n, lines: [...(old?.lines ?? []), line] });
  }
  return [...groups.values()];
}
