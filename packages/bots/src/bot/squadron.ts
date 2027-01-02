// Ход боевых кораблей без десанта (Ъ146–Ъ149): удар по флоту врага, блокада, отход в порт, стоянка у угрозы. Сопровождение высадки (Ъ145) — sea.ts.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone, type ZoneId } from '@imp/rules/board';
import { might, placeOf, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import { sharedFoes } from './aid.ts';
import { nav, pol, provincesOf } from './parts.ts';
import { blockade, holds } from './rear.ts';
import { shoreOf, strangers } from './threat.ts';
import { dispatch } from './voyage.ts';

/** Ъ146: во столько раз мощнее надо быть, чтобы искать боя: как в вылазке (Ъ75). */
const EDGE = 1.5;
/** Ъ148: с таким уроном корабль уходит в порт и стоит там, пока урона больше второго числа. */
const WORN = 50;
const MENDED = 20;

/** Ъ148: годен в дело — цел, а кто чинится дома, тот дочинился. */
export const seaworthy = (s: Ship): boolean => s.damage < (s.at === undefined ? MENDED : WORN);

/** Зоны у своих берегов: у столицы и у каждой области. */
function shores(game: Game, power: PowerId): ZoneId[] {
  const gate = portZone(game.board, capitalOf(pol(game), power));
  return [...new Set([gate, ...provincesOf(game, power).map((p) => shoreOf(game, p))].filter((z): z is ZoneId => z !== null))];
}

/** Ъ146: зона, где стоят корабли врагов и где флот их побьёт с запасом: сперва у своих берегов, потом ближняя. */
function quarry(game: Game, power: PowerId, rivals: readonly PowerId[], fleet: readonly Ship[], only?: readonly ZoneId[]): ZoneId | null {
  const from = placeOf(fleet[0]!);
  const steps = (zone: ZoneId): number => (from === zone ? 0 : (stepsBetween(game.board, pol(game), power, from, zone) ?? Infinity));
  const foes = nav(game).ships.filter((s) => s.at !== undefined && rivals.includes(s.owner));
  const zones = [...new Set(foes.map((s) => s.at!))].filter((z) => (!only || only.includes(z)) && steps(z) < Infinity && might(fleet) >= EDGE * might(foes.filter((s) => s.at === z)));
  return zones.sort((a, b) => steps(a) - steps(b) || a - b)[0] ?? null;
}

/** Приказы боевым кораблям, у которых нет десанта. `rivals` — державы-враги. */
export function squadron(game: Game, power: PowerId, rivals: readonly PowerId[], raiders: readonly Ship[]): Order[] {
  const fit = raiders.filter(seaworthy);
  // Ъ148: побитый чинится в порту — дома боя нет (Щ22).
  const orders = dispatch(game, power, raiders.filter((s) => !seaworthy(s)), 'home');
  if (!fit.length) return orders;
  const near = shores(game, power);
  const hunt = (zone: ZoneId | null): Order[] | null => (zone === null ? null : dispatch(game, power, fit, zone, { kind: 'patrol' }));
  if (rivals.length) {
    // Ъ147: душат того, кто не меньше тебя: когда каждый запирает каждого, беднеют все, а вырвавшийся — меньше прочих.
    // Ъ185: общего с союзником врага — каким бы он ни был.
    const shared = sharedFoes(game, power);
    const big = rivals.filter((r) => shared.includes(r) || provincesOf(game, r).length >= provincesOf(game, power).length);
    // Ъ146: сперва те, кто у своих берегов ловит груз и держит высадку; потом блокада (Ъ80); потом флот врага в море.
    // Ъ192: а кто уже запер порт, того оттуда не зовут.
    const shut = rivals.filter((r) => holds(game, r, fit));
    return [...orders, ...((shut.length ? blockade(game, power, shut, fit) : null) ?? hunt(quarry(game, power, rivals, fit, near)) ?? blockade(game, power, big, fit) ?? hunt(quarry(game, power, rivals, fit)) ?? dispatch(game, power, fit, 'home'))];
  }
  // Ъ149: мир — флот дома, а когда чужой флот встал у своего берега, выходит к нему, если не слабее.
  const others = strangers(game, power);
  const watched = near.filter((z) => nav(game).ships.some((s) => s.at === z && others.includes(s.owner)));
  const post = watched.find((z) => might(fit) >= might(nav(game).ships.filter((s) => s.at === z && others.includes(s.owner))));
  return [...orders, ...dispatch(game, power, fit, post ?? 'home')];
}
