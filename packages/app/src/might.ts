// «Сила держав»: показатели живых держав на сейчас и место каждой по каждому показателю. DOM нет.
// Как в оригинале (Game Status), чужие числа открыты: считается по всей партии, а не глазами игрока (`seenBy`). Казны здесь нет.
import type { GameEvent, PowerId } from '@imp/rules';
import { SHIPS } from '@imp/rules/content';
import { ARMY, isBroken, medalsOf, strengthOf, type ArmyState } from '@imp/rules/modules/army';
import { INDUSTRY, laborOf, type IndustryState } from '@imp/rules/modules/industry';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { newWorld, playing, provincesHeld } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { partsOf, totalOf, type Parts } from './mightTotal.ts';
import { politics, type Party } from './party.ts';

/** Показатели в порядке записи истории (`mightHistory.ts`): новый — только в конец. */
export const MEASURES = ['army', 'navy', 'merchant', 'land', 'labour', 'industry', 'science', 'exports', 'overseas', 'total'] as const;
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
  /** Из чего сложилась общая сила, очки. */
  readonly parts: Parts;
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
 * - `overseas` — доход колоний и богатства за прошлый ход (Й31, Й34);
 * - `total` — общая сила очками, веса — `mightTotal.ts`; из чего сложилась — `parts`.
 */
export function mightOf({ game, me, events }: Pick<Party, 'game' | 'me' | 'events'>): PowerMight[] {
  const { settings, modules } = game.state;
  const state = politics(game);
  const far = newWorld(settings);
  const { regiments } = modules[ARMY] as ArmyState;
  const { ships } = modules[NAVY] as NavyState;
  const { workers } = modules[INDUSTRY] as IndustryState;
  const science = modules[TECHNOLOGY] as TechnologyState;

  type Numbers = Record<Measure, readonly [n: number, more?: number]>;
  const numbers = (id: PowerId): { of: Numbers; parts: Parts } => {
    const troops = regiments.filter((r) => r.owner === id && !isBroken(r));
    const fleet = ships.filter((s) => s.owner === id);
    const merchants = fleet.filter((s) => SHIPS[s.kind].class === 'merchant').length;
    const overseas = Object.entries(state.owners).filter(([p, owner]) => far.has(Number(p)) && (owner === id || state.colonies[owner] === id)).length;
    const crews = Object.values(workers[id] ?? {});
    const land = provincesHeld(settings, state, id) + overseas;
    const workersAll = sum(crews.map((c) => c.total));
    const holds = sum(fleet.map((s) => SHIPS[s.kind].holds));
    const sciences = science[id]?.known.length ?? 0;
    const parts = partsOf({
      regiments: troops.map((r) => ({ kind: r.kind, strength: strengthOf(r.losses, medalsOf(r.points)) })),
      warships: fleet.map((s) => s.kind).filter((kind) => SHIPS[kind].class !== 'merchant'),
      holds, land, workers: workersAll, sciences,
    });
    const of: Numbers = {
      army: [sum(troops.map((r) => strengthOf(r.losses, medalsOf(r.points)))), troops.length],
      navy: [fleet.length - merchants],
      merchant: [holds, merchants],
      land: [land, overseas],
      labour: [workersAll, workers[id] ? laborOf(workers[id]) : 0],
      industry: [earned(events, 'industry/produced', 'power', id, (d) => sum(Object.values(d.goods ?? {}) as number[]))],
      science: [sciences],
      exports: [earned(events, 'trade/deal', 'seller', id, (d) => d.count * d.price)],
      overseas: [earned(events, 'trade/profit', 'power', id, (d) => d.money ?? 0) + earned(events, 'transport/riches', 'power', id, (d) => d.money ?? 0)],
      total: [totalOf(parts)],
    };
    return { of, parts };
  };

  const rows = playing(game.board, settings, state).map((id) => ({ id, ...numbers(id) }));
  return rows.map(({ id, of, parts }) => ({
    id,
    me: id === me,
    parts,
    marks: Object.fromEntries(MEASURES.map((m) => {
      const [n, more] = of[m];
      return [m, { n, place: 1 + rows.filter((r) => r.of[m][0] > n).length, ...(more !== undefined && { more }) }];
    })) as Record<Measure, Mark>,
  }));
}

/** Державы по показателю: сильнейшая первой, равные — в порядке партии. */
export const ranked = (table: readonly PowerMight[], measure: Measure): PowerMight[] => [...table].sort((a, b) => b.marks[measure].n - a.marks[measure].n);
