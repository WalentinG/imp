// Отношения на старте (Ъ31) и как они меняются за ход: сделки (А7) и штраф за новые области (А16, Э10). Считается в сводке по событиям хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import { DEAL_RELATION, PACT_RELATION, PROVINCE_PENALTY } from '../../content/index.ts';
import { extras, type Settings } from '../../engine/index.ts';
import type { Captured } from '../army/api.ts';
import { minorsOnMap, tribesOnMap, type Annexed } from '../politics/api.ts';
import type { Deal } from '../trade/api.ts';
import { DIPLOMACY, missionOf, type DiplomacyState, type Treaty } from './api.ts';

/** На старте отношения нулевые, с прибавкой (Ъ31) — сколько в ней; племён, которых ещё никто не видел, она не касается. */
export function startRelations(settings: Settings): DiplomacyState['relations'] {
  const more = Object.fromEntries(extras<number>(settings, DIPLOMACY));
  for (const [power, n] of Object.entries(more)) if (!Number.isInteger(n) || n < 0) throw new Error(`diplomacy: прибавка ${power} = ${n}`);
  const tribes = tribesOnMap(settings);
  return Object.fromEntries(settings.powers.map((p) => [p, Object.fromEntries(minorsOnMap(settings).map((m) => [m, tribes.includes(m) ? 0 : (more[p] ?? 0)]))]));
}

/** А7: сделки державы со страной; торги заводят одну сделку на товар и пару. Представительство — на начало хода. */
export function fromDeals(atStart: DeepReadonly<DiplomacyState>, events: readonly GameEvent[], power: PowerId, minor: string): number {
  if (!missionOf(atStart, power, minor)) return 0;
  const between = ({ seller, buyer }: Deal): boolean => (seller === power && buyer === minor) || (seller === minor && buyer === power);
  return DEAL_RELATION * events.filter((e) => e.type === 'trade/deal' && between(e.data as Deal)).length;
}

/** А16, Э10: сколько теряет держава у каждой оставшейся страны за области Старого Света, присоединённые и захваченные в этот ход; `overseas` — Новый Свет, за него так не платят (Й19). */
export function penalty(events: readonly GameEvent[], power: PowerId, overseas: ReadonlySet<ProvinceId>): number {
  const gained = events.map(({ type, data }) => {
    if (type === 'politics/annexed' && (data as Annexed).power === power) return (data as Annexed).provinces.filter((p) => !overseas.has(p)).length;
    return type === 'politics/captured' && (data as Captured).power === power && !overseas.has((data as Captured).province) ? 1 : 0;
  });
  return PROVINCE_PENALTY * gained.reduce((sum, n) => sum + n, 0);
}

/** Ы9: пакт этого хода даёт отношениям со страной +10, один раз. */
export const fromPact = (events: readonly GameEvent[], power: PowerId, minor: string): number =>
  PACT_RELATION * events.filter((e) => e.type === 'diplomacy/pact' && (e.data as Treaty).power === power && (e.data as Treaty).minor === minor).length;
