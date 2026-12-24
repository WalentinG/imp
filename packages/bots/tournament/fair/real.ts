// Итог выборки `real` — настоящие партии: победы по державам, длина партии, области и павшие.
import { SIX } from '../maps.ts';
import { range, table } from '../report.ts';
import { shareOf } from '../score.ts';
import type { FairWorld } from './game.ts';
import { sum, winsBy, winsIn } from './score.ts';

export function median(list: readonly number[]): number | null {
  const sorted = [...list].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return sorted.length ? (sorted[Math.ceil(half) - 1]! + sorted[Math.floor(half)]!) / 2 : null;
}

/** Место в `real` — это сама держава, поэтому `place` и `held` идут по именам. У живой державы есть хотя бы столица, поэтому ноль областей — пала или присоединена. */
export function realReport(worlds: readonly FairWorld[]): string {
  const games = worlds.flatMap((w) => w.games);
  const ended = shareOf(worlds.map((w) => ({ hits: winsIn([w]), of: w.games.length })));
  const turn = median(games.filter((g) => g.place !== null).map((g) => g.turns));
  const row = (name: string, cell: (place: number) => string): string => `| ${[name, ...SIX.map((_, place) => cell(place))].join(' | ')} |`;
  const held = (place: number): number[] => games.map((g) => g.held[place]!);
  return [
    `real: партий ${games.length}, с победой ${winsIn(worlds)} — ${range(ended)}; ход победы, медиана ${turn ?? '—'}`,
    '',
    table(['', ...SIX], [
      row('Побед', (place) => String(games.filter((g) => g.place === place).length)),
      row('Доля побед (95%)', (place) => range(winsBy(worlds, SIX[place]!))),
      row('Областей к концу, среднее', (place) => (games.length ? (sum(held(place)) / games.length).toFixed(1).replace('.', ',') : '—')),
      row('Пала или присоединена, партий', (place) => String(held(place).filter((n) => n === 0).length)),
    ]),
    '',
  ].join('\n');
}
