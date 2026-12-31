// Счёт мерки «сопротивление»: чистые функции над числами и событиями хода, без партии.
import type { GameEvent, PowerId } from '@imp/rules';

/** С кем война: с державой или с малой страной (и всяким, кто не держава). */
export const FOES = ['powers', 'minors'] as const;
export type Foe = (typeof FOES)[number];
export type Wars = readonly (readonly [string, string])[];
/** Хозяин области в начале хода. */
export type Owners = Readonly<Record<number, string | null | undefined>>;

/** Лидер стоит без прироста дольше стольких ходов — это застой. */
export const STALL = 30;
/** Область сменила хозяина столько раз — она ходит по рукам. */
export const FLIPS = 3;

const enemiesOf = (wars: Wars, power: string): string[] => wars.flatMap(([a, b]) => (a === power ? [b] : b === power ? [a] : []));

/** На кого держава напала в этот ход: бой на суше — по защитнику, высадка — по хозяину области, бой на море — по найденному. */
export function struck(events: readonly GameEvent[], power: PowerId, owners: Owners): string[] {
  return events.flatMap(({ type, data }): string[] => {
    const d = data as { attacker?: string; defender?: string | null; province?: number; power?: string; seeker?: string; found?: string };
    if (type === 'army/battle' && d.attacker === power) return [d.defender ?? owners[d.province!] ?? ''];
    if (type === 'navy/landing' && d.power === power) return [owners[d.province!] ?? ''];
    if (type === 'navy/battle' && d.seeker === power) return [d.found ?? ''];
    return [];
  });
}

/** Ход войны державы: `any` — воюет ли с кем-нибудь, `powers` и `minors` — с кем именно; true — войны такой есть, а атаки на таких нет.
 *  `any` — по букве мерки: ни одной своей атаки за ход, на кого бы ни было. */
export function idleWar(wars: Wars, events: readonly GameEvent[], power: PowerId, powers: readonly PowerId[], owners: Owners): Partial<Record<Foe | 'any', boolean>> {
  const kind = (name: string): Foe => (powers.includes(name) ? 'powers' : 'minors');
  const enemies = enemiesOf(wars, power);
  if (!enemies.length) return {};
  const hit = struck(events, power, owners);
  const out: Partial<Record<Foe | 'any', boolean>> = { any: !hit.length };
  for (const foe of FOES) if (enemies.some((e) => kind(e) === foe)) out[foe] = !hit.some((name) => name !== '' && kind(name) === foe);
  return out;
}

/** Сколько ходов лидер простоял сверх STALL: `most` — области лидера в начале каждого хода; прирост — больше, чем ходом раньше. */
export function stalled(most: readonly number[], limit = STALL): number {
  let [grew, turns] = [0, 0];
  most.forEach((n, i) => {
    if (i > 0 && n > most[i - 1]!) grew = i;
    if (i - grew > limit) turns++;
  });
  return turns;
}

/** Сколько областей сменили хозяина FLIPS раз и чаще: `taken` — области всех захватов партии. */
export function flips(taken: readonly number[], times = FLIPS): number {
  const count = new Map<number, number>();
  for (const p of taken) count.set(p, (count.get(p) ?? 0) + 1);
  return [...count.values()].filter((n) => n >= times).length;
}

export interface Lead { readonly first: number; readonly second: number; readonly foes: number }
/** Первый и второй по областям и сколько держав воюют с первым; при равенстве первый — кто раньше в списке. */
export function leadOf(held: readonly (readonly [PowerId, number])[], wars: Wars): Lead {
  const [first, second] = [...held].sort((a, b) => b[1] - a[1]);
  const foes = first ? enemiesOf(wars, first[0]).filter((e) => held.some(([p]) => p === e)).length : 0;
  return { first: first?.[1] ?? 0, second: second?.[1] ?? 0, foes };
}

/** Сколько отрезков дороги лежит на земле державы: оба конца на её клетках. */
export const onLand = (pairs: readonly (readonly [number, number])[], ownerOf: (cell: number) => string | null | undefined, power: PowerId): number =>
  pairs.filter(([a, b]) => ownerOf(a) === power && ownerOf(b) === power).length;

export const mean = (list: readonly number[]): number => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
/** Медиана; при чётном числе — нижняя из двух средних. */
export const median = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)] ?? NaN;
