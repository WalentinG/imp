// Белый список событий (вопрос 7 плана экрана): что игрок видит в итоге хода. DOM нет.
import type { GameEvent, PowerId } from '@imp/rules';

/** Чужие события, которые видят все: войны, мир, просьбы о защите, бои, захваты, победы, колонии. О незнакомых землях молчит `knowledge` из `unknown.ts`. Остальное чужое — тайна. */
export const PUBLIC_EVENTS: ReadonlySet<string> = new Set([
  'diplomacy/war',
  'diplomacy/peace',
  // Ы23: просьбу о защите слышат все — она и в состоянии дипломатии.
  'diplomacy/pleaded',
  'army/battle',
  'navy/battle',
  'army/captured',
  'politics/captured',
  'politics/fallen',
  'politics/won',
  'politics/colonized',
  'politics/freed',
]);

const fields = (data: unknown): Record<string, unknown> => (data && typeof data === 'object' ? (data as Record<string, unknown>) : {});

/**
 * Своё событие: держава названа в его данных — хозяином, целью или стороной.
 * Отказ в приказе — свой, только если приказ отдал сам игрок: чужой приказ «объявить мне войну» выдал бы план.
 */
export function isMine(event: GameEvent, me: PowerId): boolean {
  const data = fields(event.data);
  if ('order' in data) return fields(data.order).power === me;
  const ships = Array.isArray(data.ships) ? data.ships : [];
  return Object.values(data).includes(me) || ships.some((ship) => fields(ship).owner === me);
}

/** События хода, которые можно показать игроку `me`; порядок сохраняется. */
export const visibleEvents = (events: readonly GameEvent[], me: PowerId): GameEvent[] =>
  events.filter((event) => PUBLIC_EVENTS.has(event.type) || isMine(event, me));
