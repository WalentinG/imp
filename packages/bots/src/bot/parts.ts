// Что бот читает в партии: части состояния модулей и простые вопросы к ним. Имён стран здесь и во всём боте нет (Ъ8).
import type { Game, PowerId } from '@imp/rules';
import { borders, type Board, type CellId, type ProvinceId } from '@imp/rules/board';
import { SHIPS, type Bundle, type Good, type UnitKind } from '@imp/rules/content';
import { attackCost, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import type { CiviliansState, Unit } from '@imp/rules/modules/civilians';
import type { DiplomacyState } from '@imp/rules/modules/diplomacy';
import { laborOf, type IndustryState } from '@imp/rules/modules/industry';
import type { NavyState, Ship } from '@imp/rules/modules/navy';
import { capitalOf, minorsLeft, playing, type PoliticsState } from '@imp/rules/modules/politics';
import type { Shelf, StockState } from '@imp/rules/modules/stock';
import type { TechnologyState } from '@imp/rules/modules/technology';
import type { TradeState } from '@imp/rules/modules/trade';
import { links, type Link } from '@imp/rules/modules/transport';

export const arm = (game: Game): readonly Regiment[] => (game.state.modules.army as ArmyState).regiments;
export const civ = (game: Game): CiviliansState => game.state.modules.civilians as CiviliansState;
export const dip = (game: Game): DiplomacyState => game.state.modules.diplomacy as DiplomacyState;
export const ind = (game: Game): IndustryState => game.state.modules.industry as IndustryState;
export const nav = (game: Game): NavyState => game.state.modules.navy as NavyState;
export const pol = (game: Game): PoliticsState => game.state.modules.politics as PoliticsState;
export const tec = (game: Game): TechnologyState => game.state.modules.technology as TechnologyState;
export const trd = (game: Game): TradeState => game.state.modules.trade as TradeState;
export const shelf = (game: Game, power: PowerId): Shelf => (game.state.modules.stock as StockState)[power]!;

/** Державы, которые ещё играют, и независимые малые страны. */
export const powersOf = (game: Game): PowerId[] => playing(game.board, game.state.settings, pol(game));
export const minorsOf = (game: Game): string[] => minorsLeft(game.state.settings, pol(game));

export const regimentsOf = (game: Game, owner: string): Regiment[] => arm(game).filter((r) => r.owner === owner);
export const shipsOf = (game: Game, power: PowerId): Ship[] => nav(game).ships.filter((s) => s.owner === power);
export const isMerchant = (s: Ship): boolean => SHIPS[s.kind].class === 'merchant';

export const workersOf = (game: Game, power: PowerId): number => Object.values(ind(game).workers[power]!).reduce((sum, crew) => sum + crew.total, 0);
export const labor = (game: Game, power: PowerId): number => laborOf(ind(game).workers[power]!);
/** Все, кто ест из прихода державы (Щ6): рабочие, полки и корабли. */
export const eatersOf = (game: Game, power: PowerId): number => workersOf(game, power) + regimentsOf(game, power).length + shipsOf(game, power).length;

/** Область столицы державы или страны. */
export const homeOf = (game: Game, owner: string): ProvinceId => game.board.cells[capitalOf(pol(game), owner)]!.province;

/** Области державы по возрастанию номера. */
export const provincesOf = (game: Game, power: PowerId): ProvinceId[] => [...game.board.provinces.keys()].filter((p) => pol(game).owners[p] === power);

/** Граница областей не меняется, а спрашивают о ней часто: соседи считаются один раз на карту. */
const near = new WeakMap<Board, ReadonlyMap<ProvinceId, readonly ProvinceId[]>>();
export function neighboursOf(board: Board, province: ProvinceId): readonly ProvinceId[] {
  if (!near.has(board)) {
    const all = [...board.provinces.keys()];
    near.set(board, new Map(all.map((a) => [a, all.filter((b) => borders(board, a, b))])));
  }
  return near.get(board)!.get(province) ?? [];
}

/** Области, до которых от столицы можно дойти по суше, чьи бы они ни были; до остальных — только морем. */
export function overland(game: Game, power: PowerId): ReadonlySet<ProvinceId> {
  const reached = new Set([homeOf(game, power)]);
  for (const p of reached) for (const n of neighboursOf(game.board, p)) reached.add(n);
  return reached;
}

/** Свои области за морем: взятые с кораблей. */
export function outlands(game: Game, power: PowerId): ProvinceId[] {
  const land = overland(game, power);
  return provincesOf(game, power).filter((p) => !land.has(p));
}

/** Остров: ни до одной державы по суше не дойти, воевать с ними — только морем. */
export function islander(game: Game, power: PowerId): boolean {
  const land = overland(game, power);
  return powersOf(game).every((p) => p === power || !land.has(homeOf(game, p)));
}

/** Связь своих клеток спрашивают за ход десятки раз, а земля, владельцы и науки при этом те же: один расчёт на державу. */
const ties = new WeakMap<object, Map<PowerId, { politics: object; science: object; links: ReadonlyMap<CellId, Link> }>>();
export function linksOf(game: Game, power: PowerId): ReadonlyMap<CellId, Link> {
  const [land, politics, science] = [civ(game), pol(game), tec(game)];
  const known = ties.get(land) ?? new Map();
  ties.set(land, known);
  const old = known.get(power);
  if (old?.politics === politics && old.science === science) return old.links;
  const fresh = links(game.board, politics, land, science, power);
  known.set(power, { politics, science, links: fresh });
  return fresh;
}

/** С такой казной деньги бот уже не копит, а тратит. */
const RICH = 3000;
export const rich = (game: Game, power: PowerId): boolean => shelf(game, power).money >= RICH;

/** Хватает ли на складе на этот набор. */
export const affords = (game: Game, power: PowerId, cost: Bundle): boolean => Object.entries(cost).every(([good, n]) => shelf(game, power)[good as Good] >= n!);

/** Ч29: сколько первых из `ready` можно послать в атаку на эти деньги. */
export function affordable(game: Game, power: PowerId, ready: readonly Regiment[], money: number): Regiment[] {
  let n = ready.length;
  while (n && attackCost(tec(game), power, ready.slice(0, n)) > money) n--;
  return ready.slice(0, n);
}

/** Партия, какой её увидит следующее решение: без товаров и денег, которые уже потрачены, и без крестьян, ушедших в полк или на корабль. */
export function spend(game: Game, power: PowerId, cost: Bundle, peasants = 0): Game {
  const own = shelf(game, power);
  const left = Object.fromEntries(Object.entries(cost).map(([good, n]) => [good, own[good as Good] - n!]));
  const { workers } = ind(game);
  const { peasant } = workers[power]!;
  const modules = {
    ...game.state.modules,
    stock: { ...(game.state.modules.stock as StockState), [power]: { ...own, ...left } },
    industry: { ...ind(game), workers: { ...workers, [power]: { ...workers[power]!, peasant: { ...peasant, total: peasant.total - peasants } } } },
  };
  return { ...game, state: { ...game.state, modules } };
}

/** Ъ182: кто из строителей, инженеров и старателей работает дома: первый по номеру из живых. Погиб первый — его место занимает следующий, а не никто. */
export const foreman = (game: Game, power: PowerId, kind: UnitKind): Unit | undefined => {
  const crew = civ(game).units.filter((u) => u.power === power && u.kind === kind);
  return crew.find((u) => u.id === `${power}-${kind}-1`) ?? crew[0];
};
