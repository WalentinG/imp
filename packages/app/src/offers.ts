// Предложения хода игроку: мир (Ы7), союз (Ы10) и приглашение в империю (Ы31). Принять — свой ответный приказ в черновике:
// `peace`, `ally`, `yield`; ничего не делать — отказ. DOM нет.
import type { PowerId, Verdict } from '@imp/rules';
import type { Allied, Pact } from '@imp/rules/modules/diplomacy';
import { countryOrder, ordered, toggled, type CountryOrder } from './countryOrders.ts';
import { check, seenOf, type Draft } from './draft.ts';
import type { Party } from './party.ts';

export type OfferKind = 'peace' | 'ally' | 'union';

export interface Offer {
  readonly kind: OfferKind;
  /** Кто предлагает. */
  readonly from: PowerId;
  /** Ответный приказ. */
  readonly order: CountryOrder;
  /** Принято: ответ уже в черновике. */
  readonly taken: boolean;
  /** Можно ли принять сейчас и почему нет. */
  readonly verdict: Verdict;
}

const ANSWER: Readonly<Record<OfferKind, CountryOrder>> = { peace: 'peace', ally: 'ally', union: 'yield' };
const EVENT: Readonly<Record<string, OfferKind>> = { 'diplomacy/peaceOffered': 'peace', 'diplomacy/allianceOffered': 'ally', 'diplomacy/unionOffered': 'union' };

/** Предложения, на которые игрок ещё может ответить: мир, уже заключённый в этот ход, и уже заключённый союз — не в счёт. */
export function offersTo(party: Party): Offer[] {
  const { me, events, draft } = party;
  const seen = seenOf(party);
  const pair = (a: string, b: string, other: string): boolean => (a === me && b === other) || (b === me && a === other);
  const done = (kind: OfferKind, from: string): boolean =>
    (kind === 'peace' && events.some((e) => e.type === 'diplomacy/peace' && pair((e.data as Pact).power, (e.data as Pact).to, from))) ||
    (kind === 'ally' && events.some((e) => e.type === 'diplomacy/allied' && pair((e.data as Allied).a, (e.data as Allied).b, from)));
  const seenFrom = new Set<string>();
  return events.flatMap((e) => {
    const kind = EVENT[e.type];
    const { power, to } = e.data as Pact;
    const key = `${kind}:${power}`;
    if (!kind || to !== me || done(kind, power) || seenFrom.has(key)) return [];
    seenFrom.add(key);
    const order = ANSWER[kind];
    const taken = ordered(draft, me, order, power);
    return [{ kind, from: power, order, taken, verdict: taken ? { ok: true } : check(seen, countryOrder(me, order, power)) }];
  });
}

/** Черновик с ответом «да» или без него. */
export const answered = (draft: Draft, me: PowerId, offer: Offer, yes: boolean): Draft => (offer.taken === yes ? draft : toggled(draft, me, offer.order, offer.from));
