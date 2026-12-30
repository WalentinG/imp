// Мир посреди хода: соперники уже решили свои приказы, а бои ещё не считали. Кто просит мира, спрашивает игрока сейчас: согласие подписывает мир в этот же ход (Ю3) и отменяет атаки (Ю5). DOM нет.
import { validate, type Order } from '@imp/rules';
import { diplomacy, ordered } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import type { Offer } from './offers.ts';
import type { Party } from './party.ts';

/** Кому ответить до боёв. Своё предложение, отданное сейчас или ещё живое с прошлого хода, — уже согласие: о нём не спрашивают. */
export function trucesAsked(party: Party, rivals: readonly Order[]): Offer[] {
  const { game, me, draft } = party;
  const agreed = (foe: string): boolean => ordered(draft, me, 'peace', foe) || diplomacy(seenOf(party)).offers.some(([from, to]) => from === me && to === foe);
  return rivals.filter((o) => o.order === 'peace' && o.to === me && validate(game, o).ok && !agreed(o.power))
    .map((o): Offer => ({ kind: 'peace', from: o.power, to: o.power, order: 'peace', taken: false, verdict: { ok: true } }));
}
