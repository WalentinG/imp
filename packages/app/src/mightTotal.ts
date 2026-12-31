// Общая сила державы очками: здесь все веса. Очки, а не доли от мира: сила державы не растёт оттого, что ослаб сосед. DOM нет.
// Выпуска, вывоза и доходов из-за моря здесь нет: скачут от хода к ходу и уже видны в рабочих, земле и трюмах. Казну не раскрываем.
import { SHIPS, SHIP_KINDS, eraOf, type RegimentKind, type ShipKind } from '@imp/rules/content';

/** Из чего складывается сила, снизу вверх по столбцу. */
export const PARTS = ['army', 'land', 'navy', 'labour', 'science'] as const;
export type Part = (typeof PARTS)[number];
export type Parts = Readonly<Record<Part, number>>;

// Веса подобраны прогоном ботов на трёх мирах: войско — около 40% суммы, земля — 30, рабочие — 16, науки — 9, флот — 6.
/** Целый полк и боевой корабль по поколению: новые бьют сильнее, и войско стоит больше. */
const ARMS = [10, 13, 16, 20] as const;
const [LAND, WORKER, SCIENCE, HOLD] = [7, 3, 1, 1];

/** Поколение корабля: какой он по счёту в своём роде (Щ9). */
const generationOf = (kind: ShipKind): number => SHIP_KINDS.filter((k) => SHIPS[k].class === SHIPS[kind].class).indexOf(kind);

export interface Counts {
  /** Неразбитые полки: вид и сила, целый — 100 (Ш14). */
  readonly regiments: readonly { readonly kind: RegimentKind; readonly strength: number }[];
  /** Боевые корабли, без купцов. */
  readonly warships: readonly ShipKind[];
  readonly holds: number;
  readonly land: number;
  readonly workers: number;
  readonly sciences: number;
}

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

export const partsOf = ({ regiments, warships, holds, land, workers, sciences }: Counts): Parts => ({
  army: sum(regiments.map(({ kind, strength }) => (ARMS[eraOf(kind) - 1]! * strength) / 100)),
  land: land * LAND,
  navy: sum(warships.map((kind) => ARMS[generationOf(kind)]!)) + holds * HOLD,
  labour: workers * WORKER,
  science: sciences * SCIENCE,
});

export const totalOf = (parts: Parts): number => Math.round(sum(Object.values(parts)));

/** Для точек истории, записанных до общей силы: видов войск в них нет, все полки и корабли считаются первого поколения. */
export const plainTotal = (n: { readonly army: number; readonly navy: number; readonly merchant: number; readonly land: number; readonly labour: number; readonly science: number }): number =>
  totalOf({ army: (n.army * ARMS[0]) / 100, land: n.land * LAND, navy: n.navy * ARMS[0] + n.merchant * HOLD, labour: n.labour * WORKER, science: n.science * SCIENCE });
