// Сон полков и кораблей: спящих очередь не предлагает, пока игрок их не разбудит касанием или приказом. Движок о сне войск не знает — это забота экрана. DOM здесь нет.
import type { Game, Order, PowerId } from '@imp/rules';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { isStance } from './forceOrders.ts';

/** Свои полки в области столицы и корабли в её порту: дома они спят сами, без приказа «спать». */
export function homeForces({ board, state }: Game, me: PowerId): string[] {
  const capital = board.cells[capitalOf(state.modules[POLITICS] as PoliticsState, me)]?.province;
  const { regiments } = state.modules[ARMY] as ArmyState;
  const { ships } = state.modules[NAVY] as NavyState;
  return [
    ...regiments.filter((r) => r.owner === me && capital !== undefined && r.province === capital).map(({ id }) => id),
    ...ships.filter((s) => s.owner === me && s.at === undefined && !s.mission).map(({ id }) => id),
  ];
}

/** Кто спит в первом ходу: только полки. Корабли в порту ждут приказа, чтобы игрок сразу отправил их в море. */
export function firstAsleep(game: Game, me: PowerId): string[] {
  const ships = new Set((game.state.modules[NAVY] as NavyState).ships.map(({ id }) => id));
  return homeForces(game, me).filter((id) => !ships.has(id));
}

const ordered = (orders: readonly Order[]): Set<string> =>
  new Set(orders.filter((o) => !isStance(o)).flatMap((o) => [...(Array.isArray(o.regiments) ? (o.regiments as string[]) : []), ...(Array.isArray(o.ships) ? (o.ships as string[]) : [])]));

/** Свои отряды, полки и корабли, которых ход назад ещё не было: их только что наняли или построили. */
export function newcomers(was: Game, now: Game, me: PowerId): Set<string> {
  const all = ({ state: { modules } }: Game): string[] => [
    ...(modules[CIVILIANS] as CiviliansState).units.filter((u) => u.power === me).map(({ id }) => id),
    ...[...(modules[ARMY] as ArmyState).regiments, ...(modules[NAVY] as NavyState).ships].filter((f) => f.owner === me).map(({ id }) => id),
  ];
  const known = new Set(all(was));
  return new Set(all(now).filter((id) => !known.has(id)));
}

/** Кто спит в новом ходу: прежние спящие без приказа, если ещё живы, и все, кто дома, кроме новых: новый ждёт приказа. `was` — партия до хода. */
export function nextAsleep(was: Game, game: Game, me: PowerId, before: readonly string[], orders: readonly Order[]): string[] {
  const { regiments } = game.state.modules[ARMY] as ArmyState;
  const { ships } = game.state.modules[NAVY] as NavyState;
  const alive = new Set([...regiments, ...ships].filter((f) => f.owner === me).map(({ id }) => id));
  const sent = ordered(orders);
  const fresh = newcomers(was, game, me);
  return [...new Set([...before.filter((id) => alive.has(id) && !sent.has(id)), ...homeForces(game, me).filter((id) => !fresh.has(id))])];
}
