// Смелость флота (Щ24): когда он идёт в бой. Это настройка, а не приказ: сменили её — корабли всё ещё ждут приказа. DOM здесь нет.
import type { Game, Order, PowerId } from '@imp/rules';
import type { Courage } from '@imp/rules/content';
import type { Ship } from '@imp/rules/modules/navy';
import type { Draft } from './draft.ts';
import { braved, forceOrderOf, isStance } from './forceOrders.ts';

/** Что значит каждый уровень — словами, для подсказки и строки под кнопками. */
export const COURAGE_SAYS: Readonly<Record<Courage, string>> = {
  careful: 'Осторожно: бой, только если мы вдвое сильнее',
  normal: 'Обычно: бой, если мы не слабее',
  bold: 'Смело: бой, даже если враг вдвое сильнее',
};

const has = (order: Order, id: string): boolean => Array.isArray(order.ships) && (order.ships as string[]).includes(id);

/** Смелость корабля с черновиком. `berth` — выбранная для кораблей в порту: там боя нет, и движок возьмёт её с приказом плыть. */
export function courageOf(draft: Draft, ship: Ship, berth: ReadonlyMap<string, Courage> = new Map()): Courage {
  const order = forceOrderOf(draft, 'ships', ship.id);
  if (order) return (order.courage as Courage | undefined) ?? 'normal';
  const stance = draft.find((o) => isStance(o) && has(o, ship.id));
  if (stance) return (stance.courage as Courage | undefined) ?? 'normal';
  return ship.at === undefined ? berth.get(ship.id) ?? 'normal' : ship.mission?.courage ?? 'normal';
}

/** Черновик с этой смелостью у кораблей: у приказов меняется поле, у ждущих в море — прежнее задание с новой смелостью. Корабли в порту — забота `berth`. */
export function withCourage({ board }: Game, draft: Draft, me: PowerId, ships: readonly Ship[], courage: Courage): Draft {
  const ordered = new Set(ships.map(({ id }) => forceOrderOf(draft, 'ships', id)).filter((o) => o !== undefined));
  const idle = ships.filter((s) => s.at !== undefined && !forceOrderOf(draft, 'ships', s.id));
  const ids = new Set(idle.map(({ id }) => id));
  const kept = draft.flatMap((o): Order[] => {
    if (ordered.has(o)) return [braved(o, courage)];
    if (!isStance(o)) return [o];
    const left = (o.ships as string[]).filter((id) => !ids.has(id));
    return left.length ? [{ ...o, ships: left }] : [];
  });
  // Одно задание — один приказ: у флота в одной зоне задания могут быть разные.
  const groups = new Map<string, Ship[]>();
  for (const s of idle.filter((ship) => (ship.mission?.courage ?? 'normal') !== courage)) {
    const key = `${s.at}|${s.mission?.kind}|${s.mission?.port}|${s.mission?.to}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const fresh = [...groups.values()].map((list): Order => {
    const { kind = 'anchor', port, to } = list[0]!.mission ?? {};
    const cell = port === undefined ? undefined : board.cells[port]!;
    return braved({ power: me, order: 'mission', ships: list.map(({ id }) => id), kind, ...(cell && { port: [cell.x, cell.y] }), ...(to !== undefined && { to }), stance: true }, courage);
  });
  return [...kept, ...fresh];
}
