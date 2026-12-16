// Присоединение великих держав (Ы29–Ы33): проверка приказов `absorb` и `yield`, приглашения и согласия хода.

import { OK, no, type GameEvent, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { HOPELESS } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { ARMY, isBroken, type ArmyState } from '../army/api.ts';
import { POLITICS, UNITED, playing, type PoliticsState } from '../politics/api.ts';
import { TECHNOLOGY, unionsOpen, type TechnologyState } from '../technology/api.ts';
import type { DiplomacyState, Joined, Pact } from './api.ts';
import { dropped } from './shared.ts';

/** Ы30: у зовущего хотя бы втрое больше и областей, и неразбитых полков. */
export function hopeless(ctx: ReadCtx, power: PowerId, empire: PowerId): boolean {
  const { owners } = ctx.read<PoliticsState>(POLITICS);
  const provinces = (of: PowerId): number => Object.values(owners).filter((owner) => owner === of).length;
  const regiments = (of: PowerId): number => ctx.read<ArmyState>(ARMY).regiments.filter((r) => r.owner === of && !isBroken(r)).length;
  return [provinces, regiments].every((count) => count(empire) >= HOPELESS * count(power));
}

/** Общее для обоих приказов; `lacks` — чем отказать, если у зовущего нет науки. */
function check({ power, to }: Order, ctx: ReadCtx, pair: (other: PowerId) => readonly [empire: PowerId, weak: PowerId], lacks: string): Verdict {
  if (to === power) return no('это ты сам');
  if (typeof to !== 'string' || !playing(ctx.board, ctx.settings, ctx.read<PoliticsState>(POLITICS)).includes(to)) return no('нет такой державы');
  const [empire, weak] = pair(to);
  if (!unionsOpen(ctx.read<TechnologyState>(TECHNOLOGY), empire)) return no(lacks);
  return hopeless(ctx, weak, empire) ? OK : no('положение не безнадёжное');
}

/** Ы29: { order: 'absorb', to: 'holland' } — позвать державу в империю. */
export const checkAbsorb = (order: Order, ctx: ReadCtx): Verdict => check(order, ctx, (to) => [order.power, to], 'нужна наука');

/** Ы31: { order: 'yield', to: 'england' } — согласиться. Звали ли, решает фаза: позвать могут в этот же ход. */
export const checkYield = (order: Order, ctx: ReadCtx): Verdict => check(order, ctx, (to) => [to, order.power], 'у неё нет науки');

/**
 * Ы31: приглашения хода, потом согласия — на приглашение этого хода или прошлого. `gone` — присоединённые державы.
 * Зовущий, который в этот же ход сам присоединился, никого не берёт. Меняет `state.unions`; прежнее о `gone` забывает сводка (Ы33).
 */
export function absorb(state: DiplomacyState, calls: readonly Order[], yields: readonly Order[]): { events: GameEvent[]; gone: PowerId[] } {
  const now = calls.map((o): [PowerId, PowerId] => [o.power, o.to as PowerId]);
  const invited = (o: Order): boolean => [...state.unions, ...now].some(([empire, weak]) => empire === o.to && weak === o.power);
  /** К кому держава уходит; круга нет: зовущий всегда втрое больше (Ы30). */
  const goes = (power: PowerId): PowerId | undefined => yields.find((o) => o.power === power && invited(o) && !goes(o.to as PowerId))?.to as PowerId | undefined;
  const events: GameEvent[] = [];
  for (const order of calls) events.push(goes(order.power) ? dropped(order, UNITED) : { type: 'diplomacy/unionOffered', data: { power: order.power, to: order.to as PowerId } satisfies Pact });
  const gone: PowerId[] = [];
  for (const order of yields) {
    const { power } = order;
    if (gone.includes(power) || goes(power) !== order.to) {
      events.push(dropped(order, goes(power) || invited(order) ? UNITED : 'в империю не звали'));
      continue;
    }
    gone.push(power);
    events.push({ type: 'diplomacy/joined', data: { power: order.to as PowerId, minor: power } satisfies Joined });
  }
  state.unions = now;
  return { events, gone };
}
