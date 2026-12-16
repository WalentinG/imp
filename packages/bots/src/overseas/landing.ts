// Десант воина: какую область брать с моря и приказы флоту и полкам. Занимает три хода: приплыть, встать у берега, атаковать.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone, type ProvinceId, type ZoneId } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import { berthsAt, holdsLanding, placeOf, speedOf, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { postedIn, wins } from '../first/force.ts';
import { isMerchant, nav, pol, shipsOf } from '../first/parts.ts';
import { dispatch } from '../first/voyage.ts';

const berths = (ships: readonly Ship[]): number => ships.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
export const transports = (game: Game, power: PowerId): Ship[] => shipsOf(game, power).filter(isMerchant);

export interface Landing {
  readonly to: ProvinceId;
  readonly zone: ZoneId;
  readonly force: readonly Regiment[];
  readonly fleet: readonly Ship[];
}

/** Лучшая область для десанта из этих полков на этих кораблях: `worth` — чего она стоит, ноль — не брать; из равных — до которой меньше плыть. */
export function landing(game: Game, power: PowerId, army: readonly Regiment[], ships: readonly Ship[], worth: (to: ProvinceId) => number): Landing | null {
  const fresh = [...army].sort((a, b) => a.losses - b.losses).slice(0, berths(ships));
  const plans = fresh.length ? [...game.board.provinces.values()] : [];
  const scored = plans.flatMap(({ id: to, town }): (Landing & { score: number })[] => {
    const value = worth(to);
    const zone = value && town !== null ? portZone(game.board, town) : null;
    if (zone === null) return [];
    const posts = postedIn(game, to);
    const enough = fresh.findIndex((_, i) => wins(game, fresh.slice(0, i + 1), posts, to)) + 1;
    if (!enough) return [];
    const far = (s: Ship): number => stepsBetween(game.board, pol(game), power, placeOf(s), zone) ?? Infinity;
    const near = [...ships].sort((a, b) => Number(holdsLanding(b, power, to)) - Number(holdsLanding(a, power, to)) || far(a) - far(b));
    // Запас в один полк: к высадке часть могут потрепать.
    const need = Math.min(fresh.length, enough + 1);
    let n = 0;
    while (n < near.length && berths(near.slice(0, n)) < need) n++;
    const fleet = near.slice(0, n);
    const turns = 2 + Math.max(...fleet.map(far)) / speedOf(fleet) - (berthsAt(nav(game), power, to) ? 1 : 0);
    return Number.isFinite(turns) ? [{ to, zone, force: fresh.slice(0, berths(fleet)), fleet, score: value / turns }] : [];
  });
  return scored.sort((a, b) => b.score - a.score || a.to - b.to)[0] ?? null;
}

/** Приказы одному десанту. Атакуют полки из любой области с портом (Щ43), и только когда победят. */
export function embark(game: Game, power: PowerId, { to, zone, fleet, force }: Landing): Order[] {
  const orders = dispatch(game, power, fleet, zone, { kind: 'landing', to });
  const wave = force.slice(0, berthsAt(nav(game), power, to));
  if (wave.length && wins(game, wave, postedIn(game, to), to)) orders.push({ power, order: 'attack', regiments: wave.map((r) => r.id), to });
  return orders;
}

/** Кому десанта нет — домой, возить товар. */
export const homeward = (game: Game, power: PowerId, ships: readonly Ship[]): Order[] => dispatch(game, power, ships, 'home');
