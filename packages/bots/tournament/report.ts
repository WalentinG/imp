// Итог турнира и замера мест текстом, таблицами для заметок свода.
import { SIX, type MapName } from './maps.ts';
import type { Match, Seats } from './match.ts';
import { beats, percent, row, shareIn, shareOf, type Share } from './score.ts';

const table = (head: readonly string[], rows: readonly string[]): string => [`| ${head.join(' | ')} |`, `|${' --- |'.repeat(head.length)}`, ...rows].join('\n');
const range = ({ share, low, high }: Share): string => `${percent(share)} (${percent(low)}–${percent(high)})`;
const total = (list: readonly number[]): number => list.reduce((sum, n) => sum + n, 0);

export function matchReport(rival: string, matches: readonly Match[], maps: readonly MapName[]): string {
  const line = (name: string, some: readonly Match[]): string => {
    const [won, lost, none] = [total(some.map((m) => m.won)), total(some.map((m) => m.lost)), total(some.map((m) => m.none))];
    return `| ${name} | ${won + lost + none}; ${won + lost} | ${won} : ${lost} | ${range(shareIn(some))} |`;
  };
  return [
    `Новый бот против ${rival}: ${beats(matches, maps) ? 'обыграл' : 'не обыграл'}`,
    table(['Карта', 'Партий; с победой', 'Новый : прежний', 'Доля побед нового (95%)'], [...maps.map((map) => line(map, matches.filter((m) => m.map === map))), line('все', matches)]),
    `Строка для заметок (Ъ39): ${row('версия', 'что изменено', matches, maps)}`,
    '',
  ].join('\n');
}

export function seatsReport(all: readonly Seats[], maps: readonly MapName[]): string {
  const part = (map: MapName, field: 'places' | 'powers'): string => {
    const some = all.filter((s) => s.map === map);
    const cells = SIX.map((_, i) => `${total(some.map((s) => s[field][i]!))}: ${range(shareOf(some.map((s) => ({ hits: s[field][i]!, of: total(s[field]) }))))}`);
    const won = total(some.flatMap((s) => s.places));
    return `| ${[map, `${won + total(some.map((s) => s.none))}; ${won}`, ...cells].join(' | ')} |`;
  };
  return [
    'Победы по месту, с запада на восток',
    table(['Карта', 'Партий; с победой', ...SIX.map((_, i) => String(i + 1))], maps.map((map) => part(map, 'places'))),
    '',
    'Победы по номеру в списке держав',
    table(['Карта', 'Партий; с победой', ...SIX], maps.map((map) => part(map, 'powers'))),
    '',
  ].join('\n');
}
