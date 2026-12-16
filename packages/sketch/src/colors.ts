// Цвет страны: у шести держав свой, остальным — по порядку названий.

const POWERS: Readonly<Record<string, string>> = { england: '#c8102e', france: '#2a52be', holland: '#f28c28', portugal: '#1e8f4e', spain: '#d4a800', sweden: '#36a3d9' };
const OTHERS = ['#8e44ad', '#7f5539', '#d6589f', '#4a7c59', '#5c6bc0', '#a1887f', '#00897b', '#9aa32b', '#6d4c41', '#ef6c00', '#546e7a', '#ad1457'];

/** Цвета всех названных владельцев; одинаковый список даёт одинаковые цвета. */
export function ownerColors(names: Iterable<string>): Map<string, string> {
  const rest = [...new Set(names)].filter((name) => !POWERS[name]).sort();
  return new Map([...Object.entries(POWERS), ...rest.map((name, i) => [name, OTHERS[i % OTHERS.length]!] as const)]);
}
