// Приказы дипломатии в черновике: `consulate`, `embassy`, `join`, `war`, `peace`, `aid`. DOM здесь нет.
// Правило замены: первые пять — по одному приказу на страну, кнопка ставит и снимает; `aid` — план целиком,
// один на державу. План помощи, равный плану движка (А9), приказа не требует.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { GIFTS, JOIN_RELATION } from '@imp/rules/content';
import { DIPLOMACY, missionOf, relationOf, type AidPlan, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { check, type Draft } from './draft.ts';

export type CountryOrder = 'consulate' | 'embassy' | 'join' | 'war' | 'peace';

export const diplomacy = (seen: Game): DiplomacyState => seen.state.modules[DIPLOMACY] as DiplomacyState;

/** У войны и мира страна стоит в поле `to`, у остальных — в `minor`. */
export const countryOrder = (me: PowerId, order: CountryOrder, country: string): Order =>
  order === 'war' || order === 'peace' ? { power: me, order, to: country } : { power: me, order, minor: country };

const about = (o: Order, me: PowerId, order: string, country: string): boolean => o.power === me && o.order === order && (o.to ?? o.minor) === country;

export const ordered = (draft: Draft, me: PowerId, order: CountryOrder, country: string): boolean => draft.some((o) => about(o, me, order, country));

/** Поставить приказ, а стоящий — снять. */
export const toggled = (draft: Draft, me: PowerId, order: CountryOrder, country: string): Draft =>
  ordered(draft, me, order, country) ? draft.filter((o) => !about(o, me, order, country)) : [...draft, countryOrder(me, order, country)];

/** Суммы подарка по возрастанию, с нулём: «не дарить». */
export const GIFT_STEPS: readonly number[] = [0, ...[...GIFTS.keys()].sort((a, b) => a - b)];

const kept = (seen: Game, me: PowerId): AidPlan => diplomacy(seen).aid[me] ?? {};
const same = (a: AidPlan, b: AidPlan): boolean => Object.keys({ ...a, ...b }).every((key) => (a[key] ?? 0) === (b[key] ?? 0));

/** План помощи на этот ход: из черновика, а без приказа — тот, что помнит движок. */
export const aidPlanOf = (seen: Game, draft: Draft, me: PowerId): AidPlan => (draft.find((o) => o.power === me && o.order === 'aid')?.plan as AidPlan | undefined) ?? kept(seen, me);

/** Приказ `aid`, каким он станет с суммой для страны; ноль — страна уходит из плана. */
export function aidWith(seen: Game, draft: Draft, me: PowerId, minor: string, sum: number): Order {
  const { [minor]: _, ...rest } = aidPlanOf(seen, draft, me);
  return { power: me, order: 'aid', plan: sum > 0 ? { ...rest, [minor]: sum } : rest };
}

export function withAid(seen: Game, draft: Draft, me: PowerId, minor: string, sum: number): Draft {
  const rest = draft.filter((o) => !(o.power === me && o.order === 'aid'));
  const next = aidWith(seen, draft, me, minor, sum);
  return same(next.plan as AidPlan, kept(seen, me)) ? rest : [...rest, next];
}

export const checkAid = (seen: Game, draft: Draft, me: PowerId, minor: string, sum: number): Verdict => check(seen, aidWith(seen, draft, me, minor, sum));

/** Чего не хватает, чтобы страна присоединилась (А10, А11): всё разом, а не первая причина из `check`. Пусто — можно звать. */
export function joinGaps(seen: Game, me: PowerId, minor: string): string[] {
  const state = diplomacy(seen);
  const mine = relationOf(state, me, minor);
  const rivals = seen.state.settings.powers.filter((p) => p !== me && relationOf(state, p, minor) >= mine);
  return [
    missionOf(state, me, minor) !== 'embassy' ? 'нет посольства' : '',
    mine < JOIN_RELATION ? `отношения ${mine} из ${JOIN_RELATION}` : '',
    rivals.length ? `отношения не хуже у: ${rivals.join(', ')}` : '',
  ].filter(Boolean);
}
