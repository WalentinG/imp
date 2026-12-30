// Приказы дипломатии в черновике: `consulate`, `embassy`, `join`, `pact`, `defend`, `war`, `peace`, `ally`, `leave`, `absorb`, `yield`, `aid`. DOM здесь нет.
// Правило замены: все, кроме последнего, — по одному приказу на страну, кнопка ставит и снимает; `aid` — план целиком,
// один на державу. План помощи, равный плану движка (А9), приказа не требует.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { GIFTS, JOIN_RELATION, MISSIONS, MISSION_COST, type Mission } from '@imp/rules/content';
import { DIPLOMACY, missionOf, relationOf, type AidPlan, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { check, type Draft } from './draft.ts';

/** `defend` — заступиться за малую страну (Ы23–Ы28); `absorb` — позвать державу в империю, `yield` — согласиться (Ы29–Ы33). */
const COUNTRY_ORDERS = ['consulate', 'embassy', 'join', 'pact', 'defend', 'war', 'peace', 'ally', 'leave', 'absorb', 'yield'] as const;
export type CountryOrder = (typeof COUNTRY_ORDERS)[number];

/** Приказы, где страна стоит в поле `to`; у остальных она в `minor`. */
const ADDRESSED: readonly CountryOrder[] = ['war', 'peace', 'ally', 'leave', 'absorb', 'yield'];

export const diplomacy = (seen: Game): DiplomacyState => seen.state.modules[DIPLOMACY] as DiplomacyState;

export const countryOrder = (me: PowerId, order: CountryOrder, country: string): Order =>
  ADDRESSED.includes(order) ? { power: me, order, to: country } : { power: me, order, minor: country };

const about = (o: Order, me: PowerId, order: string, country: string): boolean => o.power === me && o.order === order && (o.to ?? o.minor) === country;

export const ordered = (draft: Draft, me: PowerId, order: CountryOrder, country: string): boolean => draft.some((o) => about(o, me, order, country));

/** Поставить приказ, а стоящий — снять. */
export const toggled = (draft: Draft, me: PowerId, order: CountryOrder, country: string): Draft =>
  ordered(draft, me, order, country) ? draft.filter((o) => !about(o, me, order, country)) : [...draft, countryOrder(me, order, country)];

/** Приказы этого хода стране: договоры и дела, без плана помощи. */
export const orderedFor = (draft: Draft, me: PowerId, country: string): Draft => draft.filter((o) => (COUNTRY_ORDERS as readonly string[]).includes(o.order) && about(o, me, o.order, country));

/** Снять со страны её приказ. */
export const cleared = (draft: Draft, me: PowerId, country: string): Draft => {
  const gone = orderedFor(draft, me, country);
  return draft.filter((o) => !gone.includes(o));
};

/** Касание страны с делом в руке: тот же приказ снимается, другой — сменяет прежний: на карте у страны один знак. */
export const struck = (draft: Draft, me: PowerId, order: CountryOrder, country: string): Draft =>
  ordered(draft, me, order, country) ? cleared(draft, me, country) : [...cleared(draft, me, country), countryOrder(me, order, country)];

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

/** Сколько денег уйдёт на представительства черновика и на помощь: её план платится каждый ход. */
export const countrySpending = (seen: Game, draft: Draft, me: PowerId): number =>
  draft.filter((o) => o.power === me && (MISSIONS as readonly string[]).includes(o.order)).reduce((sum, o) => sum + (MISSION_COST[o.order as Mission].money ?? 0), 0) +
  Object.values(aidPlanOf(seen, draft, me)).reduce((sum, n) => sum + n, 0);
