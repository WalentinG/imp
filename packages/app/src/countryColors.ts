// Краски стран на экране «Страны», пока карта не открыта: те же и в том же порядке, что раздаёт `@imp/atlas` (`src/signs.js`). DOM здесь нет.
const POWERS: Readonly<Record<string, string>> = { england: '#c8102e', france: '#2a52be', holland: '#f28c28', portugal: '#1e8f4e', spain: '#d4a800', sweden: '#36a3d9' };
const OTHERS = ['#8e44ad', '#7f5539', '#d6589f', '#4a7c59', '#5c6bc0', '#a1887f', '#00897b', '#9aa32b', '#6d4c41', '#ef6c00', '#546e7a', '#ad1457'];

/** Краски владельцев земли: у держав свои, остальным — по алфавиту. */
export function countryColors(owners: Iterable<string>): ReadonlyMap<string, string> {
  const rest = [...new Set(owners)].filter((id) => !(id in POWERS)).sort();
  return new Map([...Object.entries(POWERS), ...rest.map((id, i): [string, string] => [id, OTHERS[i % OTHERS.length]!])]);
}
