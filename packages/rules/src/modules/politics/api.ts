// Что другие модули видят у politics: кто владеет областью и где столица.
import type { DeepReadonly, PowerId } from '../../core/index.ts';
import { cellAt, type Board, type CellId, type ProvinceId } from '../../board/index.ts';
import type { Settings } from '../../engine/index.ts';

export const POLITICS = 'politics';

export interface PoliticsState {
  /** Владелец области. Области без записи ничьи. */
  owners: Record<ProvinceId, PowerId>;
  /** Клетка столицы державы. */
  capitals: Record<PowerId, CellId>;
}

type State = DeepReadonly<PoliticsState>;

/** Владелец клетки; null — море или ничья область. */
export function ownerOf(board: Board, state: State, cell: CellId): PowerId | null {
  const province = board.cells[cell]?.province ?? 0;
  return state.owners[province] ?? null;
}

export function capitalOf(state: State, power: PowerId): CellId {
  const cell = state.capitals[power];
  if (cell === undefined) throw new Error(`У державы ${power} нет столицы`);
  return cell;
}

/** Клетки державы по возрастанию номера. */
export function cellsOf(board: Board, state: State, power: PowerId): CellId[] {
  return board.cells.filter((c) => state.owners[c.province] === power).map((c) => c.id);
}

export interface PoliticsSettings {
  readonly powers?: Readonly<Record<PowerId, { readonly provinces: readonly ProvinceId[]; readonly capital?: readonly [number, number] }>>;
}

function capitalIn(board: Board, power: PowerId, provinces: readonly ProvinceId[], given?: readonly [number, number]): CellId {
  if (given) {
    const cell = cellAt(board, given[0], given[1]);
    if (!cell || !provinces.includes(cell.province)) throw new Error(`politics: столица ${power} (${given}) не в её областях`);
    return cell.id;
  }
  const town = board.towns.find((t) => t.capital && provinces.includes(t.province));
  if (!town) throw new Error(`politics: в областях ${power} нет столицы, укажите capital`);
  return town.cell;
}

/**
 * Расстановка на начало партии по настройкам. Она же — init модуля politics.
 * Открыта другим модулям потому, что в init модуль не видит чужих частей состояния,
 * а расставить отряды и стартовые постройки без столиц и областей нельзя.
 */
export function startingPolitics(board: Board, settings: Settings): PoliticsState {
  const given = (settings.modules[POLITICS] as PoliticsSettings | undefined)?.powers;
  const all = [...board.provinces.keys()];
  if (!given && settings.powers.length > 1) throw new Error('politics: для нескольких держав нужны настройки областей');
  const state: PoliticsState = { owners: {}, capitals: {} };
  for (const power of settings.powers) {
    const own = given ? given[power] : { provinces: all };
    if (!own) throw new Error(`politics: нет областей для ${power}`);
    for (const province of own.provinces) {
      if (!board.provinces.has(province)) throw new Error(`politics: области ${province} нет на карте`);
      if (state.owners[province]) throw new Error(`politics: область ${province} отдана дважды`);
      state.owners[province] = power;
    }
    state.capitals[power] = capitalIn(board, power, own.provinces, own.capital);
  }
  for (const power of Object.keys(given ?? {}))
    if (!settings.powers.includes(power)) throw new Error(`politics: области заданы для ${power}, а такой державы нет`);
  return state;
}
