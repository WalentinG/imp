// Купленная земля: что продаётся и почём, покупка и потеря (Й21–Й24, конец раздела 5 свода «Новый Свет»).

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Cell } from '../../board/index.ts';
import { landPrice, type Good } from '../../content/index.ts';
import { hostOf, ownerOf, playing, type Annexed } from '../politics/api.ts';
import type { Land } from './access.ts';
import { lotOf, type Bought, type CiviliansState, type LotLost, type Unit } from './api.ts';

/** Й22, Й23: цена клетки чужой страны для этой державы; строка — почему её не купить. Пустят ли туда купца, говорит access.ts. */
export function offer({ board, politics, state }: Land, power: PowerId, { id, terrain }: Cell): number | string {
  if (ownerOf(board, politics, id) === power) return 'эту землю не продают';
  if (lotOf(state, id)) return 'земля уже куплена';
  const found = terrain!.needsSurvey ? state.surveys[power]?.[id] : (terrain!.resource as Good | null);
  if (found === undefined) return 'руда не разведана';
  return (found && landPrice(found)) ?? 'эту землю не продают';
}

/** Й21: клетка, на которой стоит купец, теперь его державы. Меняет `state`. */
export function buy(state: CiviliansState, { power, cell }: DeepReadonly<Unit>, price: number): GameEvent {
  state.lots[cell] = power;
  return { type: 'civilians/bought', data: { power, cell, price } satisfies Bought };
}

/** Й44: держава присоединилась — её покупки у новой державы. Меняет `state`. */
export function inherit(state: CiviliansState, events: readonly GameEvent[]): void {
  for (const { type, data } of events) {
    if (type !== 'politics/annexed' || !(data as Annexed).union) continue;
    for (const [cell, buyer] of Object.entries(state.lots)) if (buyer === (data as Annexed).minor) state.lots[Number(cell)] = (data as Annexed).power;
  }
}

/** Покупка держится, пока область у независимой страны или в своей колонии (Й42), а покупатель играет; постройки остаются. Меняет `state`. */
export function lapse({ board, settings, politics, state }: Land & { readonly state: CiviliansState }): GameEvent[] {
  const alive = playing(board, settings, politics);
  const events: GameEvent[] = [];
  for (const [id, power] of Object.entries(state.lots)) {
    const cell = Number(id);
    const owner = ownerOf(board, politics, cell);
    const host = owner === null ? null : hostOf(politics, owner);
    if (host !== null && (host === power ? owner !== power : !settings.powers.includes(host)) && alive.includes(power)) continue;
    delete state.lots[cell];
    // Хозяину области покупка больше не нужна: земля и так его.
    if (owner !== power) events.push({ type: 'civilians/lotLost', data: { power, cell } satisfies LotLost });
  }
  return events;
}
