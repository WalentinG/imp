// «Страны»: что игрок знает о стране — войска на виду, друзья и торговля с ним. Только из партии глазами игрока (`seenBy`). DOM здесь нет.
import type { GameEvent } from '@imp/rules';
import { FRIEND_RELATION } from '@imp/rules/content';
import { ARMY, isBroken, type ArmyState } from '@imp/rules/modules/army';
import { relationOf } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import type { Deal } from '@imp/rules/modules/trade';
import type { Scene } from './countryParts.ts';

/** «1 полк», «3 полка», «5 полков». */
export function many(n: number, [one, few, lots]: readonly [string, string, string]): string {
  const [ten, hundred] = [n % 10, n % 100];
  return `${n} ${ten === 1 && hundred !== 11 ? one : ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? few : lots}`;
}

/** Сколько полков и кораблей страны видно игроку: чужие — только на открытой земле и в видимом море. */
export function forcesSeen({ seen }: Pick<Scene, 'seen'>, id: string): { regiments: number; ships: number } {
  const { regiments } = seen.state.modules[ARMY] as ArmyState;
  const { ships } = seen.state.modules[NAVY] as NavyState;
  return { regiments: regiments.filter((r) => r.owner === id && !isBroken(r)).length, ships: ships.filter((s) => s.owner === id).length };
}

/** Сделки прошлого хода между страной и игроком: сколько штук мы купили у неё и продали ей. */
export function tradeWith(events: readonly GameEvent[], me: string, id: string): { bought: number; sold: number } {
  const deals = events.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal);
  const count = (seller: string, buyer: string): number => deals.filter((d) => d.seller === seller && d.buyer === buyer).reduce((sum, d) => sum + d.count, 0);
  return { bought: count(id, me), sold: count(me, id) };
}

/** Друзья малой страны (Ы6): державы, у кого с ней отношения не ниже `FRIEND_RELATION`. */
export const friendsOf = ({ seen, state }: Pick<Scene, 'seen' | 'state'>, id: string): string[] =>
  seen.state.settings.powers.filter((p) => relationOf(state, p, id) >= FRIEND_RELATION);

/** Одной строкой: войска на виду и торговля прошлого хода. */
export function seenWords(scene: Scene, id: string): string {
  const { me, events = [] } = scene;
  const { regiments, ships } = forcesSeen(scene, id);
  const army = [regiments && many(regiments, ['полк', 'полка', 'полков']), ships && many(ships, ['корабль', 'корабля', 'кораблей'])].filter(Boolean).join(', ');
  const { bought, sold } = id === me ? { bought: 0, sold: 0 } : tradeWith(events, me, id);
  const trade = [bought && `купили у неё ${bought}`, sold && `продали ей ${sold}`].filter(Boolean).join(', ');
  return [id === me ? `Войска: ${army || 'нет'}` : `Видно: ${army || 'войск нет'}`, trade && `За ход ${trade}`].filter(Boolean).join(' · ');
}
