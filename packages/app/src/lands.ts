// «Книга», раздел «Земли»: что даёт каждая своя область за ход и что из этого не вывезти. DOM нет.
// Выработка клетки и её связь со столицей — из движка (`yieldOf`, `ways`); вывезти можно не больше уровня перевозки (П6).
// Деление трюмов — общее на державу: его итог сверху (`haul.ts`), по областям — только то, что упирается в путь.
import type { Game, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { GOODS, type Good } from '@imp/rules/content';
import { CIVILIANS, levelOf, yieldOf, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, cellsOf, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { ways } from '@imp/rules/modules/transport';
import { provinceCell, provinceName } from './places.ts';

/** Товар области: сколько выработают клетки и сколько из этого не довезти — нет пути или мал уровень. */
export interface Yield {
  readonly good: Good;
  readonly made: number;
  readonly stuck: number;
  /** Сколько из `stuck` — нет пути вовсе (П5); остальное упирается в уровень перевозки (П6). */
  readonly roadless: number;
}

export interface Land {
  readonly province: number;
  readonly name: string;
  /** Клетка города: туда смотрит карта по касанию. */
  readonly cell: { x: number; y: number } | undefined;
  readonly capital: boolean;
  readonly goods: readonly Yield[];
  /** Освоение клеток с товаром: сумма уровней и сколько можно поднять до предела земли. */
  readonly level: number;
  readonly most: number;
}

export function landsOf(seen: Game, me: PowerId): Land[] {
  const { board, state } = seen;
  const politics = state.modules[POLITICS] as PoliticsState;
  const land = state.modules[CIVILIANS] as CiviliansState;
  const roads = ways(board, politics, land, state.modules[TECHNOLOGY] as TechnologyState, me);
  const home = board.cells[capitalOf(politics, me)]!.province;
  const by = new Map<number, CellId[]>();
  for (const cell of cellsOf(board, politics, me)) {
    const { province } = board.cells[cell]!;
    by.set(province, [...(by.get(province) ?? []), cell]);
  }
  const lands = [...by].map(([province, cells]): Land => {
    const made = new Map<Good, { made: number; stuck: number; roadless: number }>();
    let level = 0;
    let most = 0;
    for (const cell of cells) {
      const terrain = board.cells[cell]!.terrain;
      if (terrain && !terrain.water && terrain.resource) {
        level += levelOf(land, cell);
        most += terrain.maxLevel;
      }
      const got = yieldOf(board, land, cell);
      if (!got) continue;
      const link = roads.get(cell);
      const way = Math.max(link?.land ?? 0, link?.water ?? 0);
      const out = Math.min(got.amount, way);
      const row = made.get(got.good) ?? { made: 0, stuck: 0, roadless: 0 };
      made.set(got.good, { made: row.made + got.amount, stuck: row.stuck + got.amount - out, roadless: row.roadless + (way ? 0 : got.amount) });
    }
    const goods = GOODS.filter((g) => made.has(g)).map((good) => ({ good, ...made.get(good)! }));
    return { province, name: provinceName(seen, me, province), cell: provinceCell(seen, me, province), capital: province === home, goods, level, most };
  });
  const sum = (l: Land): number => l.goods.reduce((n, g) => n + g.made, 0);
  return lands.sort((a, b) => Number(b.capital) - Number(a.capital) || sum(b) - sum(a) || a.name.localeCompare(b.name, 'ru'));
}
