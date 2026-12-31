// «Сила держав»: показатели живых держав на сейчас и место каждой по каждому показателю. DOM нет.
// Как в оригинале (Game Status), чужие числа открыты: считается по всей партии, а не глазами игрока (`seenBy`). Казны здесь нет.
import type { GameEvent, PowerId } from '@imp/rules';
import { SHIPS } from '@imp/rules/content';
import { ARMY, isBroken, medalsOf, strengthOf, type ArmyState } from '@imp/rules/modules/army';
import { INDUSTRY, laborOf, type IndustryState } from '@imp/rules/modules/industry';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { newWorld, playing, provincesHeld } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { politics, type Party } from './party.ts';

/** Показатели в порядке свитков. */
export const MEASURES = ['army', 'navy', 'merchant', 'land', 'labour', 'industry', 'science', 'exports', 'overseas'] as const;
export type Measure = (typeof MEASURES)[number];

/** Эти считаются по событиям прошлого хода: на первом ходу у всех ноль. */
export const LAST_TURN: ReadonlySet<Measure> = new Set(['industry', 'exports', 'overseas']);

export interface Mark {
  /** Главное число: по нему место и высота столбца. */
  readonly n: number;
  /** Место среди живых держав, с 1; равные делят место. */
  readonly place: number;
  /** Второе число показателя, см. `mightOf`; у кого его нет — поля нет. */
  readonly more?: number;
}

export interface PowerMight {
  readonly id: PowerId;
  readonly me: boolean;
  readonly marks: Readonly<Record<Measure, Mark>>;
}

type Data = Record<string, any>; // данные событий описаны в api модулей; здесь читаются только названные поля
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
/** Сумма по событиям одного вида, где держава стоит в поле `who`. */
const earned = (events: readonly GameEvent[], type: string, who: string, id: PowerId, of: (d: Data) => number): number =>
  sum(events.filter((e) => e.type === type && (e.data as Data)[who] === id).map((e) => of(e.data as Data)));

/**
 * Таблица держав, что ещё в игре, в порядке партии. Главное число и второе (`more`):
 * - `army` — сила армии: сумма сил неразбитых полков (Ш14, целый полк — 100); `more` — сколько полков;
 * - `navy` — боевые корабли (не купцы);
 * - `merchant` — трюмы всех кораблей, дома и в море; `more` — сколько купцов;
 * - `land` — области: Старый Свет и заморские вместе; `more` — из них за морем, с областями племён-колоний (Й37);
 * - `labour` — рабочие; `more` — их труд за ход (Л1);
 * - `industry` — штук товара, выпущенных заводом за прошлый ход;
 * - `science` — открытые науки;
 * - `exports` — выручка от продаж на рынке за прошлый ход;
 * - `overseas` — доход колоний и богатства за прошлый ход (Й31, Й34).
 */
export function mightOf({ game, me, events }: Pick<Party, 'game' | 'me' | 'events'>): PowerMight[] {
  const { settings, modules } = game.state;
  const state = politics(game);
  const far = newWorld(settings);
  const { regiments } = modules[ARMY] as ArmyState;
  const { ships } = modules[NAVY] as NavyState;
  const { workers } = modules[INDUSTRY] as IndustryState;
  const science = modules[TECHNOLOGY] as TechnologyState;

  const numbers = (id: PowerId): Record<Measure, readonly [n: number, more?: number]> => {
    const troops = regiments.filter((r) => r.owner === id && !isBroken(r));
    const fleet = ships.filter((s) => s.owner === id);
    const merchants = fleet.filter((s) => SHIPS[s.kind].class === 'merchant').length;
    const overseas = Object.entries(state.owners).filter(([p, owner]) => far.has(Number(p)) && (owner === id || state.colonies[owner] === id)).length;
    const crews = Object.values(workers[id] ?? {});
    return {
      army: [sum(troops.map((r) => strengthOf(r.losses, medalsOf(r.points)))), troops.length],
      navy: [fleet.length - merchants],
      merchant: [sum(fleet.map((s) => SHIPS[s.kind].holds)), merchants],
      land: [provincesHeld(settings, state, id) + overseas, overseas],
      labour: [sum(crews.map((c) => c.total)), workers[id] ? laborOf(workers[id]) : 0],
      industry: [earned(events, 'industry/produced', 'power', id, (d) => sum(Object.values(d.goods ?? {}) as number[]))],
      science: [science[id]?.known.length ?? 0],
      exports: [earned(events, 'trade/deal', 'seller', id, (d) => d.count * d.price)],
      overseas: [earned(events, 'trade/profit', 'power', id, (d) => d.money ?? 0) + earned(events, 'transport/riches', 'power', id, (d) => d.money ?? 0)],
    };
  };

  const rows = playing(game.board, settings, state).map((id) => ({ id, of: numbers(id) }));
  return rows.map(({ id, of }) => ({
    id,
    me: id === me,
    marks: Object.fromEntries(MEASURES.map((m) => {
      const [n, more] = of[m];
      return [m, { n, place: 1 + rows.filter((r) => r.of[m][0] > n).length, ...(more !== undefined && { more }) }];
    })) as Record<Measure, Mark>,
  }));
}

/** Державы по показателю: сильнейшая первой, равные — в порядке партии. */
export const ranked = (table: readonly PowerMight[], measure: Measure): PowerMight[] => [...table].sort((a, b) => b.marks[measure].n - a.marks[measure].n);
