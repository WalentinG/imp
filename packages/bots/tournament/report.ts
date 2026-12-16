// Итог турнира и замера мест текстом, таблицами для заметок свода.
import { LEVEL_NAMES, type Level } from '../src/index.ts';
import { SIX, type MapName } from './maps.ts';
import type { Rungs } from './levels.ts';
import type { Casts } from './cast.ts';
import type { Match, Seats } from './match.ts';
import { beats, percent, row, shareIn, shareOf, type Share } from './score.ts';

const table = (head: readonly string[], rows: readonly string[]): string => [`| ${head.join(' | ')} |`, `|${' --- |'.repeat(head.length)}`, ...rows].join('\n');
const range = ({ share, low, high }: Share): string => (Number.isNaN(share) ? '—' : `${percent(share)} (${percent(low)}–${percent(high)})`);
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

/** Приёмка 10в: победы держав с характерами, ход первой своей войны и сколько боевых кораблей держали. */
export function castReport(all: readonly Casts[], maps: readonly MapName[]): string {
  const rows = [...maps.map((map) => [map, all.filter((c) => c.map === map)] as const), ['все', all] as const];
  const mean = (list: readonly number[], digits: number): string => (list.length ? (total(list) / list.length).toFixed(digits).replace('.', ',') : '—');
  const part = (title: string, cell: (some: readonly Casts[], power: number) => string): string => {
    const line = ([name, some]: (typeof rows)[number]): string => {
      const games = some.flatMap((c) => c.games);
      return `| ${[name, `${games.length}; ${games.filter((g) => g.winner).length}`, ...SIX.map((_, i) => cell(some, i))].join(' | ')} |`;
    };
    return `${title}\n${table(['Карта', 'Партий; с победой', ...SIX], rows.map(line))}\n`;
  };
  const games = (some: readonly Casts[]): Casts['games'] => some.flatMap((c) => c.games);
  return [
    part('Победы (95%)', (some, i) => `${games(some).filter((g) => g.winner === SIX[i]).length}: ${range(shareOf(some.map((c) => ({ hits: c.games.filter((g) => g.winner === SIX[i]).length, of: c.games.filter((g) => g.winner).length }))))}`),
    part('Ход первой своей войны, среднее; в скольких партиях была', (some, i) => {
      const wars = games(some).flatMap((g) => g.wars[i] ?? []);
      return `${mean(wars, 0)}; ${wars.length}`;
    }),
    part('Больше всего боевых кораблей разом, среднее', (some, i) => mean(games(some).map((g) => g.raiders[i]!), 2)),
  ].join('\n');
}

/** Приёмка 10г: как часто на каждом уровне побеждает бот на месте человека — среди партий с победой и среди всех. */
export function levelsReport(all: readonly Rungs[], maps: readonly MapName[]): string {
  const line = (level: Level): string => {
    const some = all.map((r) => ({ map: r.map, ...r.levels[level] }));
    const won = (map: MapName): number => total(some.filter((r) => r.map === map).map((r) => r.won));
    const [ended, games] = [some.map((r) => ({ hits: r.won, of: r.won + r.lost })), some.map((r) => ({ hits: r.won, of: r.won + r.lost + r.none }))];
    return `| ${[level, `${total(games.map((g) => g.of))}; ${total(ended.map((g) => g.of))}`, ...maps.map(won), total(some.map((r) => r.won)), range(shareOf(ended)), range(shareOf(games))].join(' | ')} |`;
  };
  return ['Победы бота на месте человека по уровням', table(['Уровень', 'Партий; с победой', ...maps, 'все', 'Доля среди побед (95%)', 'Доля всех партий (95%)'], LEVEL_NAMES.map(line)), ''].join('\n');
}
