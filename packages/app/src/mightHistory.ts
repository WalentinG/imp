// История «Силы держав»: точка показателей на каждый ход, живёт в записи партии. DOM нет.
import type { PowerId } from '@imp/rules';
import { LAST_TURN, MEASURES, mightOf, type Measure } from './might.ts';
import { plainTotal } from './mightTotal.ts';
import type { Party } from './party.ts';

/** Показатели всех держав на начало хода. */
export interface Point {
  readonly year: number;
  /** По державе партии (`settings.powers`): главные числа в порядке `MEASURES`; павшая — пустой список. Новый показатель дописывать только в конец `MEASURES`. */
  readonly of: readonly (readonly number[])[];
}

export function pointOf(party: Pick<Party, 'game' | 'me' | 'events'>): Point {
  const table = mightOf(party);
  const { year, settings } = party.game.state;
  return { year, of: settings.powers.map((id) => { const power = table.find((p) => p.id === id); return power ? MEASURES.map((m) => power.marks[m].n) : []; }) };
}

/** Показатель державы в точке. Точки, записанные до общей силы, десятого числа не несут: оно считается из остальных. */
function numberAt(row: readonly number[], measure: Measure): number {
  const of = (m: Measure): number => row[MEASURES.indexOf(m)] ?? 0;
  if (measure !== 'total' || row.length > MEASURES.indexOf('total')) return of(measure);
  return plainTotal({ army: of('army'), navy: of('navy'), merchant: of('merchant'), land: of('land'), labour: of('labour'), science: of('science') });
}

export interface Line {
  readonly id: PowerId;
  readonly me: boolean;
  /** Держава выбыла: линия кончается раньше листа. */
  readonly fallen: boolean;
  readonly spots: readonly (readonly [year: number, n: number])[];
}

/** За столько ходов усредняется то, что считают за ход: одна продажа не должна рисовать забор. */
export const SPAN = 5;

/** Линия каждой державы по годам, в порядке партии; без единой точки державы в списке нет. */
export function linesOf(history: readonly Point[], powers: readonly PowerId[], me: PowerId, measure: Measure): Line[] {
  const span = LAST_TURN.has(measure) ? SPAN : 1;
  // У первой точки прошлого хода ещё нет: её ноль — не показатель.
  const known = span > 1 ? history.slice(1) : history;
  return powers.flatMap((id, i) => {
    const alive = known.filter((p) => p.of[i]?.length);
    const spots = alive.map(({ year }, k) => {
      const near = alive.slice(Math.max(0, k + 1 - span), k + 1).map((p) => numberAt(p.of[i]!, measure));
      return [year, near.reduce((a, b) => a + b, 0) / near.length] as const;
    });
    return spots.length ? [{ id, me: id === me, fallen: spots.at(-1)![0] !== history.at(-1)!.year, spots }] : [];
  });
}
