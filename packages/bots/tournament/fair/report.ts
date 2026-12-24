// Итог турнира «Честной карты» текстом, таблицами для заметок свода.
import { SIX } from '../maps.ts';
import { range, table } from '../report.ts';
import { percent, shareOf, type Share } from '../score.ts';
import type { FairWorld, Sample } from './game.ts';
import { realReport } from './real.ts';
import { areKitsEven, byPrice, gap, heldAt, isEven, predicts, ranks, winsBy, winsIn, winsOf } from './score.ts';
import { STYLE_NAMES, isFree, styleWins } from './styles.ts';

/** Раздел 5 свода: столько партий с победой нужно выборке, чтобы ошибка доли была около 3 пунктов. */
const ENOUGH = 600;

const number = (n: number): string => n.toFixed(2).replace('.', ',');
const mean = ({ share, low, high }: Share): string => `${number(share)} (${number(low)}–${number(high)})`;
const yes = (is: boolean): string => (is ? 'да' : 'нет');
const line = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

export function fairReport(sample: Sample, worlds: readonly FairWorld[]): string {
  if (sample === 'real') return realReport(worlds);
  const wins = winsIn(worlds);
  const games = worlds.flatMap((w) => w.games);
  const ended = shareOf(worlds.map((w) => ({ hits: winsIn([w]), of: w.games.length })));
  const turns = games.filter((g) => g.place !== null).map((g) => g.turns);
  const head = `${sample}: миров ${worlds.length}, партий ${games.length}, с победой ${wins} — ${range(ended)}; средний ход победы ${turns.length ? Math.round(turns.reduce((a, b) => a + b, 0) / turns.length) : '—'}`;
  if (!wins) return `${head}\n`;
  return [
    head,
    ...(wins < ENOUGH ? [`Побед меньше ${ENOUGH}: ошибка доли больше 3 пунктов, вывод по ним ненадёжен`] : []),
    '',
    'По цене, от самого дорогого места к самому дешёвому (Ь29)',
    table(['', ...SIX.map((_, i) => String(i + 1))], [
      line(['Побед', ...ranks(worlds).map(range)]),
      line(['Областей к концу', ...SIX.map((_, rank) => mean(heldAt(worlds, (w) => byPrice(w)[rank]!)))]),
    ]),
    '',
    'По земле, кто бы на ней ни сидел',
    table(['', ...SIX], [
      line(['Побед', ...SIX.map((_, place) => range(winsOf(worlds, () => [place])))]),
      line(['Областей к концу', ...SIX.map((_, place) => mean(heldAt(worlds, () => place)))]),
    ]),
    '',
    ...(sample === 'mixed' ? styles(worlds) : sample === 'kits' || sample === 'party' ? names(worlds) : [`Ь30, все места 16,7% ± 3 пункта: ${yes(isEven(worlds))}`, gapLine(worlds)]),
    '',
  ].join('\n');
}

function gapLine(worlds: readonly FairWorld[]): string {
  const { share, low, high } = gap(worlds);
  return `Ь31, два дорогих места минус два дешёвых: ${percent(share)} (${percent(low)}–${percent(high)}), выше нуля: ${yes(predicts(worlds))}`;
}

const names = (worlds: readonly FairWorld[]): string[] => [
  'По имени державы: набор едет за ним (Ь41)',
  table(['', ...SIX], [line(['Побед', ...SIX.map((power) => range(winsBy(worlds, power)))])]),
  `Ь41, все имена 16,7% ± 3 пункта: ${yes(areKitsEven(worlds))}`,
];

const styles = (worlds: readonly FairWorld[]): string[] => [
  'Победы земли по характерам (Ь49)',
  table(['Земля', ...STYLE_NAMES, 'Три характера по 10%'], SIX.map((power, place) => line([power, ...styleWins(worlds, place).map(String), yes(isFree(worlds, place))]))),
];
