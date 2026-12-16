// Ь23: последние очки — по клетке: самой дешёвой державе её «много», самой дорогой — равнина.
import { EVEN } from './areas.ts';
import { boardOf, priceOf, ranked, type Draft, type Nation } from './draft.ts';
import type { CellId } from './field.ts';
import { pathsOf } from './paths.ts';
import { cellValue } from './price.ts';
import { CODES, LITTLE, MUCH, SHARES, TILT, tilted, type Code, type Counts } from './shares.ts';
import { sealed, type Walled } from './walls.ts';

const PLAIN = '.';
const BUSH = 's';

const countsOf = ({ codes }: Draft, { cells }: Nation): Counts => {
  const counts = Object.fromEntries(CODES.map((code) => [code, 0])) as Counts;
  for (const id of cells) counts[codes.get(id)!]++;
  return counts;
};

/** Ь18 цел, ни один вид местности у державы не пропал, никто не закрыт горами целиком. */
function sound(draft: Draft): boolean {
  const powers = draft.nations.filter((n) => n.power);
  const counts = new Map(powers.map((n) => [n.name, countsOf(draft, n)]));
  return [...counts.values()].every((c) => CODES.every((code) => c[code] > 0)) && tilted(counts, new Map(powers.map((n) => [n.name, n.cells.size]))) && !draft.nations.some((n) => sealed(draft, n));
}

/** Мир без одной лишней или с одной нужной клеткой у державы: первый, где разброс упал; null — такой замены нет. */
function change({ draft, report, walls }: Walled, nation: Nation, raise: boolean): Walled | null {
  const counts = countsOf(draft, nation);
  const { turns } = pathsOf(boardOf(draft), nation.numbers, nation.capital);
  const { much } = TILT[nation.name]!;
  // Лишнее — вид, которого больше всего против обычной доли Ь17.
  const excess = (code: Code): number => (100 * counts[code]) / (SHARES[code] * nation.cells.size);
  // За пределы Ь18 замена не выходит: «много» остаётся между × 1,3 и × 1,5, прочее — не меньше самого малого «мало».
  const spare = (code: Code): boolean => excess(code) > (code === much ? MUCH : LITTLE)[0];
  if (raise && excess(much) >= MUCH[1]) return null;
  const order = raise ? [PLAIN, BUSH] as const : CODES.filter((code) => cellValue(code) > cellValue(BUSH) && spare(code)).sort((a, b) => excess(b) - excess(a));
  const free = [...nation.cells].filter((id) => !draft.fixed.has(id) && !walls.has(id) && turns.has(id));
  // Сперва ближние клетки: они стоят дороже, и менять приходится меньше.
  const near = (a: CellId, b: CellId): number => turns.get(a)! - turns.get(b)! || a - b;
  for (const code of order)
    for (const id of free.filter((cell) => draft.codes.get(cell) === code).sort(near)) {
      const next = { ...draft, codes: new Map(draft.codes).set(id, raise ? much : PLAIN) };
      if (!sound(next)) continue;
      const made = { draft: next, report: priceOf(next), walls };
      if (made.report.spread < report.spread) return made;
      break;
    }
  return null;
}

/** Меняет по клетке, пока разброс больше 5% и от замены он падает. */
export function evenCells(start: Walled): Walled {
  let now = start;
  while (now.report.spread > EVEN) {
    const order = ranked(now.report);
    const nation = (name: string): Nation => now.draft.nations.find((n) => n.name === name)!;
    const options = [change(now, nation(order[0]!), true), change(now, nation(order.at(-1)!), false)].filter((made) => made !== null);
    if (!options.length) return now;
    now = options.reduce((a, b) => (b.report.spread < a.report.spread ? b : a));
  }
  return now;
}
