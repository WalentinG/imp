// Краски стран на карте и на экране «Страны». Державы и племена — как в `@imp/atlas` (`src/signs.js`), малые страны — разные серые. DOM здесь нет.
import type { Game } from '@imp/rules';
import { minorsOnMap, tribesOnMap } from '@imp/rules/modules/politics';
import type { Attitude, Treaty } from './countryTies.ts';

const POWERS: Readonly<Record<string, string>> = { england: '#c8102e', france: '#2a52be', holland: '#f28c28', portugal: '#1e8f4e', spain: '#e6bf00', sweden: '#2f95ec' };
const OTHERS = ['#8e44ad', '#7f5539', '#d6589f', '#4a7c59', '#5c6bc0', '#a1887f', '#00897b', '#9aa32b', '#6d4c41', '#ef6c00', '#546e7a', '#ad1457'];

/** По алфавиту: Шотландия (alba), Берн, Корсика, Дания, Фландрия, Генуя. Порядок подобран по мирам: частые соседи — далёкие оттенки. */
const GREYS = ['#565a5e', '#2b2d30', '#a8abae', '#7f8387', '#d0d2d4', '#f4f4f2'];

/** Серые малых стран; список — все малые страны партии, чтобы краска не менялась, когда одна из них ушла. */
export const greys = (minors: readonly string[]): ReadonlyMap<string, string> => new Map([...minors].sort().map((id, i) => [id, GREYS[i % GREYS.length]!]));

/** Серые всех малых стран партии; у племён Нового Света краски цветные. */
export function minorGreys(settings: Game['state']['settings']): ReadonlyMap<string, string> {
  const tribes = tribesOnMap(settings);
  return greys(minorsOnMap(settings).filter((id) => !tribes.includes(id)));
}

/** Краски владельцев земли: у держав свои, остальным — по алфавиту. */
export function countryColors(owners: Iterable<string>): ReadonlyMap<string, string> {
  const rest = [...new Set(owners)].filter((id) => !(id in POWERS)).sort();
  return new Map([...Object.entries(POWERS), ...rest.map((id, i): [string, string] => [id, OTHERS[i % OTHERS.length]!])]);
}

/** Краски карты «Отношения к вам» и слова к ним, от вражды к своим. */
export const ATTITUDES = {
  war: { color: '#a32219', word: 'война' },
  cold: { color: '#d08a45', word: 'холодно' },
  even: { color: '#cbb98f', word: 'ровно' },
  friend: { color: '#a3b257', word: 'друг' },
  ally: { color: '#5f9446', word: 'союз' },
  me: { color: '#1f6a43', word: 'вы' },
} as const satisfies Readonly<Record<Attitude, { color: string; word: string }>>;

/** Краски карты «Войны и союзы» открытой страны и слова к ним; у неё самой в легенде имя. */
export const TREATIES = {
  self: { color: '#24607c', word: '' },
  war: { color: '#a32219', word: 'война' },
  ally: { color: '#5f9446', word: 'союз' },
  pact: { color: '#a3b257', word: 'пакт' },
  none: { color: '#cbb98f', word: 'ничего' },
} as const satisfies Readonly<Record<Treaty, { color: string; word: string }>>;
