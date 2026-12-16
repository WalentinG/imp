// Ь44, Ь45: кому какое место. Чем больше соседи и форма похожи на настоящие, тем вероятнее раскладка.
import type { Cells } from './field.ts';
import type { Random } from './random.ts';
import { around, meets, stretch } from './shape.ts';

/** Кто с кем рядом на самом деле и насколько это важно. Португалии здесь нет: она отрезается от Испании (Ь46). */
export const REAL: readonly (readonly [string, string, number])[] = [
  ['spain', 'france', 4],
  ['france', 'flanders', 1],
  ['flanders', 'holland', 1],
  ['holland', 'denmark', 1],
  ['denmark', 'sweden', 1],
  ['france', 'bern', 1],
  ['bern', 'genoa', 1],
  ['genoa', 'corsica', 1],
  ['england', 'france', 1.5],
  ['england', 'flanders', 0.5],
  ['england', 'holland', 0.5],
];
/** Через такой пролив страны ещё соседи. */
const STRAIT = 4;
/** Раскладка на очко хуже выпадает во столько раз реже: похожие соседи вероятнее, но не обязательны. */
const ODDS = 6;
/** Ь45: плюс — место вытянутое, минус — кучное. */
const FORM: Readonly<Record<string, number>> = { sweden: 2, france: -2, holland: -2 };

function orders(n: number): number[][] {
  if (n === 0) return [[]];
  return orders(n - 1).flatMap((order) => Array.from({ length: n }, (_, i) => [...order.slice(0, i), n - 1, ...order.slice(i)]));
}

/**
 * Места материка → имена. Первые места — для держав, остальные — для малых стран; ответ — имя каждого места по порядку.
 */
export function nameSeats(random: Random, seats: readonly Cells[], powers: readonly string[], minors: readonly string[], island: Cells): string[] {
  const rims = seats.map((seat) => around(seat, 1));
  const near = seats.map((seat) => rims.map((rim) => meets(seat, rim)));
  const reach = around(island, STRAIT);
  const overseas = seats.map((seat) => meets(seat, reach));
  const forms = seats.map(stretch);
  const places = orders(powers.length).flatMap((p) => orders(minors.length).map((m) => [...p, ...m.map((i) => i + powers.length)]));
  const names = [...powers, ...minors];
  const score = (place: readonly number[]): number => {
    const at = (name: string): number | undefined => place[names.indexOf(name)];
    let sum = 0;
    for (const [a, b, weight] of REAL) {
      const [i, j] = [at(a), at(b)];
      if (j !== undefined && (a === 'england' ? overseas[j] : i !== undefined && near[i]![j])) sum += weight;
    }
    for (const name in FORM) sum += FORM[name]! * forms[at(name)!]!;
    return sum;
  };
  const scores = places.map(score);
  const best = scores.reduce((a, b) => Math.max(a, b));
  const chances = scores.map((n) => ODDS ** (n - best));
  let left = random() * chances.reduce((a, b) => a + b);
  const place = places[chances.findIndex((chance) => (left -= chance) < 0)] ?? places[scores.indexOf(best)]!;
  return seats.map((_, seat) => names[place.indexOf(seat)]!);
}
