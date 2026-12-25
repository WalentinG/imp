// Что другие модули видят у politics: кто владеет областью и где столица.
import { no, type DeepReadonly, type GameEvent, type PowerId } from '../../core/index.ts';
import { cellAt, type Board, type CellId, type ProvinceId } from '../../board/index.ts';
import type { OrderCheck, Settings } from '../../engine/index.ts';

export const POLITICS = 'politics';

export interface PoliticsState {
  /** Владелец области: держава или малая страна (З1). Области без записи ничьи. */
  owners: Record<ProvinceId, string>;
  /** Клетка столицы державы или малой страны. У страны, которая присоединилась (А13) или пала, записи нет; у державы, павшей или присоединённой (Ы32), остаётся. */
  capitals: Record<string, CellId>;
  /** Й37: племя-колония → держава-хозяин. Области в `owners` остаются за племенем. */
  colonies: Record<string, PowerId>;
  /** Я3: кто победил; null — пока никто. */
  winner: PowerId | null;
}

type State = DeepReadonly<PoliticsState>;

/** Владелец клетки; null — море или ничья область. */
export function ownerOf(board: Board, state: State, cell: CellId): string | null {
  const province = board.cells[cell]?.province ?? 0;
  return state.owners[province] ?? null;
}

/** Й37: держава, которой принадлежит страна: у колонии — хозяин, у остальных — сама страна. */
export const hostOf = (state: State, country: string): string => state.colonies[country] ?? country;

/** Кто правит областью: владелец, а у земли колонии — её хозяин (Й41); null — ничья. */
export const rulerOf = (state: State, province: ProvinceId): string | null => {
  const owner = state.owners[province];
  return owner === undefined ? null : hostOf(state, owner);
};

export function capitalOf(state: State, owner: string): CellId {
  const cell = state.capitals[owner];
  if (cell === undefined) throw new Error(`У ${owner} нет столицы`);
  return cell;
}

/** Клетки державы или малой страны по возрастанию номера. */
export function cellsOf(board: Board, state: State, owner: string): CellId[] {
  return [...board.provinces.values()].filter(({ id }) => state.owners[id] === owner).flatMap(({ cells }) => cells).sort((a, b) => a - b);
}

/** Э4: стоит ли столица державы или малой страны на её земле; у павшей — нет. */
const stands = (board: Board, state: State, owner: string): boolean => ownerOf(board, state, capitalOf(state, owner)) === owner;

/** Э7: державы, которые ещё играют, в порядке настройки. */
export const playing = (board: Board, settings: Settings, state: State): PowerId[] => settings.powers.filter((p) => stands(board, state, p));

/** Э7: проверки приказов модуля, которые сначала отказывают павшей державе. */
export const ifPlaying = (checks: Readonly<Record<string, OrderCheck>>): Record<string, OrderCheck> =>
  Object.fromEntries(Object.entries(checks).map(([name, check]): [string, OrderCheck] => [name, (order, ctx) => (stands(ctx.board, ctx.read<PoliticsState>(POLITICS), order.power) ? check(order, ctx) : no('держава пала'))]));

/** Клетки нынешних столиц: столица павшей державы — обычный город (Э5). */
export const capitalCells = (board: Board, state: State): CellId[] => Object.keys(state.capitals).filter((owner) => stands(board, state, owner)).map((owner) => capitalOf(state, owner));

/** Данные события politics/fallen: страна пала (Э4). */
export interface Fallen {
  /** Держава или малая страна. */
  readonly country: string;
  /** Кто взял столицу. */
  readonly power: PowerId;
  /** Области, которые стали ничьими (Э5). */
  readonly provinces: readonly ProvinceId[];
}

/** Ы32: державы, присоединённые в этот ход. Спрашивать после фазы `victory`. */
export const unitedIn = (events: readonly GameEvent[]): PowerId[] =>
  events.filter((e) => e.type === 'politics/annexed').map((e) => e.data as Annexed).filter((a) => a.union).map((a) => a.minor);

/** Страны, павшие в этот ход, и присоединённые державы (Ы33): после хода нет ни тех, ни других. Спрашивать после фазы `land`. */
export const fallenIn = (events: readonly GameEvent[]): string[] => [...events.filter((e) => e.type === 'politics/fallen').map((e) => (e.data as Fallen).country), ...unitedIn(events)];

export const UNITED = 'держава присоединилась в этот ход';
/** Почему приказ державы, отданный в начале хода, отпадает (Э7, Ы32); null — она играет. */
export const goneWhy = (events: readonly GameEvent[], power: PowerId): string | null =>
  unitedIn(events).includes(power) ? UNITED : fallenIn(events).includes(power) ? 'держава пала' : null;

/** Данные события politics/won. */
export interface Won {
  readonly power: PowerId;
  readonly provinces: number;
  readonly needed: number;
}

/** Данные события politics/annexed: области малой страны или державы перешли державе (А13, Ы32). */
export interface Annexed {
  readonly power: PowerId;
  readonly minor: string;
  readonly provinces: readonly ProvinceId[];
  /** Ы32: присоединилась держава; `minor` — её имя. */
  readonly union?: true;
}

/** Данные события politics/colonized: племя стало колонией державы (Й37) или перешло к ней с прежним хозяином (Й44). */
export interface Colonized {
  readonly power: PowerId;
  readonly tribe: string;
}

/** Данные события politics/freed: хозяин пал, колония снова племя (Й44). */
export interface Freed {
  readonly tribe: string;
}

/** Я1, Й2: сколько областей нужно для победы: больше половины всех областей Старого Света, ничьи тоже в счёт. */
export function provincesToWin(board: Board, settings: Settings): number {
  const overseas = newWorld(settings);
  return Math.floor([...board.provinces.keys()].filter((p) => !overseas.has(p)).length / 2) + 1;
}

/** Й2: сколько областей владельца идёт в счёт победы: только Старый Свет. */
export function provincesHeld(settings: Settings, state: State, owner: string): number {
  const overseas = newWorld(settings);
  return Object.entries(state.owners).filter(([p, o]) => o === owner && !overseas.has(Number(p))).length;
}

/** Области и столица на старте; без `capital` столица — город-столица в этих областях. */
interface Realm {
  readonly provinces: readonly ProvinceId[];
  readonly capital?: readonly [number, number];
}

export interface PoliticsSettings {
  readonly powers?: Readonly<Record<PowerId, Realm>>;
  /** З1: малые страны на карте. */
  readonly minors?: Readonly<Record<string, Realm>>;
  /** Й1: племена; их области на всю партию — Новый Свет. */
  readonly tribes?: Readonly<Record<string, Realm>>;
}

const given = (settings: Settings): PoliticsSettings => (settings.modules[POLITICS] as PoliticsSettings | undefined) ?? {};

/** Й12: имена племён в порядке настройки. */
export const tribesOnMap = (settings: Settings): readonly string[] => Object.keys(given(settings).tribes ?? {});

/** Й1: чьей была область Нового Света в начале партии: народ на ней остаётся и под новым хозяином. */
export const nativesOf = (settings: Settings): Readonly<Record<ProvinceId, string>> =>
  Object.fromEntries(Object.entries(given(settings).tribes ?? {}).flatMap(([tribe, own]) => own.provinces.map((p) => [p, tribe])));

/** З1, Й12: имена малых стран, которые стоят на карте, в порядке настройки; племена — тоже малые страны, они последние. */
export const minorsOnMap = (settings: Settings): readonly string[] => [...Object.keys(given(settings).minors ?? {}), ...tribesOnMap(settings)];

/** Малые страны, которые ещё стоят на карте, с колониями (Й38): у присоединённой (А13) и у павшей (Э8) столицы нет. */
export const minorsLeft = (settings: Settings, state: State): string[] => minorsOnMap(settings).filter((m) => m in state.capitals);

/** Й1: области Нового Света, чьи бы они ни были сейчас; остальные — Старый Свет. */
export const newWorld = (settings: Settings): ReadonlySet<ProvinceId> => new Set(Object.values(given(settings).tribes ?? {}).flatMap((own) => own.provinces));

function capitalIn(board: Board, owner: string, provinces: readonly ProvinceId[], given?: readonly [number, number]): CellId {
  if (given) {
    const cell = cellAt(board, given[0], given[1]);
    if (!cell || !provinces.includes(cell.province)) throw new Error(`politics: столица ${owner} (${given}) не в её областях`);
    return cell.id;
  }
  const town = board.towns.find((t) => t.capital && provinces.includes(t.province));
  if (!town) throw new Error(`politics: в областях ${owner} нет столицы, укажите capital`);
  return town.cell;
}

/**
 * Расстановка на начало партии по настройкам. Она же — init модуля politics.
 * Открыта другим модулям потому, что в init модуль не видит чужих частей состояния,
 * а расставить отряды и стартовые постройки без столиц и областей нельзя.
 */
export function startingPolitics(board: Board, settings: Settings): PoliticsState {
  const { powers, minors = {}, tribes = {} } = given(settings);
  const all = [...board.provinces.keys()];
  if (!powers && settings.powers.length > 1) throw new Error('politics: для нескольких держав нужны настройки областей');
  const state: PoliticsState = { owners: {}, capitals: {}, colonies: {}, winner: null };
  const settle = (owner: string, own: Realm): void => {
    for (const province of own.provinces) {
      if (!board.provinces.has(province)) throw new Error(`politics: области ${province} нет на карте`);
      if (state.owners[province]) throw new Error(`politics: область ${province} отдана дважды`);
      state.owners[province] = owner;
    }
    state.capitals[owner] = capitalIn(board, owner, own.provinces, own.capital);
  };
  for (const power of settings.powers) {
    const own = powers ? powers[power] : { provinces: all };
    if (!own) throw new Error(`politics: нет областей для ${power}`);
    settle(power, own);
  }
  for (const [minor, own] of [...Object.entries(minors), ...Object.entries(tribes)]) {
    if (!minor || settings.powers.includes(minor) || state.capitals[minor] !== undefined) throw new Error(`politics: имя малой страны пустое или занято: ${minor}`);
    settle(minor, own);
  }
  for (const power of Object.keys(powers ?? {}))
    if (!settings.powers.includes(power)) throw new Error(`politics: области заданы для ${power}, а такой державы нет`);
  return state;
}
