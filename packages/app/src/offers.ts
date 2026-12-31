// Предложения хода игроку: мир (Ы7), союз (Ы10), приглашение в империю (Ы31) и вызов союзника на войну (Ы16). Принять — свой ответный приказ
// в черновике: `peace`, `ally`, `yield`, `war` напавшему; ничего не делать — отказ. DOM нет.
import type { PowerId, Verdict } from '@imp/rules';
import type { Allied, Call, Pact } from '@imp/rules/modules/diplomacy';
import { countryOrder, diplomacy, ordered, toggled, type CountryOrder } from './countryOrders.ts';
import { check, seenOf, type Draft } from './draft.ts';
import type { Party } from './party.ts';

export type OfferKind = 'peace' | 'ally' | 'union' | 'call';

export interface Offer {
  readonly kind: OfferKind;
  /** Кто предлагает или зовёт. */
  readonly from: PowerId;
  /** О ком ответный приказ: сам предложивший, а на вызов — напавший на него. */
  readonly to: PowerId;
  /** Ответный приказ. */
  readonly order: CountryOrder;
  /** Принято: ответ уже в черновике. */
  readonly taken: boolean;
  /** Можно ли принять сейчас и почему нет. */
  readonly verdict: Verdict;
  /** Союз (Ы34): в войну с кем вступит предложивший и с кем — игрок. */
  readonly wars?: { readonly theirs: readonly PowerId[]; readonly mine: readonly PowerId[] };
}

const ANSWER: Readonly<Record<OfferKind, CountryOrder>> = { peace: 'peace', ally: 'ally', union: 'yield', call: 'war' };
const EVENT: Readonly<Record<string, OfferKind>> = { 'diplomacy/peaceOffered': 'peace', 'diplomacy/allianceOffered': 'ally', 'diplomacy/unionOffered': 'union' };

/** Предложения, на которые игрок ещё может ответить: мир, уже заключённый в этот ход, и уже заключённый союз — не в счёт. Вызовы — первыми: молчание рвёт союз. */
export function offersTo(party: Party): Offer[] {
  const { me, events, draft } = party;
  const seen = seenOf(party);
  const pair = (a: string, b: string, other: string): boolean => (a === me && b === other) || (b === me && a === other);
  const done = (kind: OfferKind, from: string): boolean =>
    (kind === 'peace' && events.some((e) => e.type === 'diplomacy/peace' && pair((e.data as Pact).power, (e.data as Pact).to, from))) ||
    (kind === 'ally' && events.some((e) => e.type === 'diplomacy/allied' && pair((e.data as Allied).a, (e.data as Allied).b, from)));
  const offer = (kind: OfferKind, from: PowerId, to: PowerId): Offer => {
    const order = ANSWER[kind];
    const taken = ordered(draft, me, order, to);
    return { kind, from, to, order, taken, verdict: taken ? { ok: true } : check(seen, countryOrder(me, order, to)) };
  };
  const calls = (diplomacy(seen).calls as readonly Call[]).filter((c) => c.ally === me).map((c) => offer('call', c.victim, c.attacker));
  const seenFrom = new Set<string>();
  return [...calls, ...events.flatMap((e) => {
    const kind = EVENT[e.type];
    const { power, to } = e.data as Pact;
    const key = `${kind}:${power}`;
    if (!kind || to !== me || done(kind, power) || seenFrom.has(key)) return [];
    seenFrom.add(key);
    return [offer(kind, power, power)];
  })];
}

/** О чём спрашивают после хода: о мире и союзе уже спросили до боёв (`truce.ts`). */
export const offersAfter = (party: Party): Offer[] => offersTo(party).filter((o) => o.kind !== 'peace' && o.kind !== 'ally');

/** Черновик с ответом «да» или без него. */
export const answered = (draft: Draft, me: PowerId, offer: Offer, yes: boolean): Draft => (offer.taken === yes ? draft : toggled(draft, me, offer.order, offer.to));
