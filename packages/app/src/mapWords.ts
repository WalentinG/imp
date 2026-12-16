// Русские подписи на схеме: `@imp/sketch` пишет имена стран и городов так, как они стоят в движке. DOM здесь нет.
import { WORDS } from './words.ts';

const NAMES = new Map(Object.entries({ ...WORDS.town, ...WORDS.country, ...WORDS.tribe }).map(([id, name]) => [id.toLowerCase(), name]));
const KNOWN = new RegExp(`(?<![A-Za-z])(${[...NAMES.keys()].join('|')})(?![A-Za-z])`, 'gi');

/** Подписи и подсказки рисунка по-русски; остальной SVG не тронут, незнакомое имя остаётся как есть. */
export const russianMap = (svg: string): string =>
  svg.replace(/>[^<>]+<\/(?:text|title)>/g, (text) =>
    text.replace(KNOWN, (id) => {
      const name = NAMES.get(id.toLowerCase())!;
      return id === id.toUpperCase() ? name.toUpperCase() : name;
    }));
