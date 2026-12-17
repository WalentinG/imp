// Краски стран на экране «Страны». Державы и племена — как на карте `@imp/atlas` (`src/signs.js`), малые страны — приглушённые серые. DOM здесь нет.
const POWERS: Readonly<Record<string, string>> = { england: '#c8102e', france: '#2a52be', holland: '#f28c28', portugal: '#1e8f4e', spain: '#d4a800', sweden: '#36a3d9' };
const OTHERS = ['#8e44ad', '#7f5539', '#d6589f', '#4a7c59', '#5c6bc0', '#a1887f', '#00897b', '#9aa32b', '#6d4c41', '#ef6c00', '#546e7a', '#ad1457'];

/** Соседи на карте должны различаться, поэтому светлые и тёмные идут через один. */
const GREYS = ['#b9b6ad', '#999a96', '#c9c5ba', '#a7a59d', '#8d908e', '#b0b4b2'];

/** Серые малых стран; список — все малые страны партии, чтобы краска не менялась, когда одна из них ушла. */
export const greys = (minors: readonly string[]): ReadonlyMap<string, string> => new Map([...minors].sort().map((id, i) => [id, GREYS[i % GREYS.length]!]));

/** Краски владельцев земли: у держав свои, остальным — по алфавиту. */
export function countryColors(owners: Iterable<string>): ReadonlyMap<string, string> {
  const rest = [...new Set(owners)].filter((id) => !(id in POWERS)).sort();
  return new Map([...Object.entries(POWERS), ...rest.map((id, i): [string, string] => [id, OTHERS[i % OTHERS.length]!])]);
}
