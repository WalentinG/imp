// Мир и союз посреди хода: соперники уже решили свои приказы, а бои ещё не считали. Кто просит мира или предлагает союз, спрашивает игрока сейчас: согласие подписывает
// договор в этот же ход. Мир (Ю3) отменяет атаки (Ю5), новый союзник сразу вступает в войны игрока, а игрок — в его (Ы34). DOM нет.
import { validate, type Order } from '@imp/rules';
import { sharedWars } from '@imp/rules/modules/diplomacy';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { countryOrder, diplomacy, ordered } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import type { Offer } from './offers.ts';
import type { Party } from './party.ts';

/** На что ответить до боёв: сперва мир, потом союзы. Своё предложение, отданное сейчас или ещё живое с прошлого хода, — уже согласие: о нём не спрашивают. */
export function treatiesAsked(party: Party, rivals: readonly Order[]): Offer[] {
  const { game, me, draft } = party;
  const state = diplomacy(seenOf(party));
  const asked = (kind: 'peace' | 'ally', mine: readonly (readonly [string, string])[]): string[] =>
    rivals.filter((o) => o.order === kind && o.to === me && validate(game, o).ok && !ordered(draft, me, kind, o.power) && !mine.some(([from, to]) => from === me && to === o.power)).map((o) => o.power);
  const offer = (kind: 'peace' | 'ally', from: string): Offer => ({ kind, from, to: from, order: kind, taken: false, verdict: validate(game, countryOrder(me, kind, from)) });
  const powers = playing(game.board, game.state.settings, game.state.modules[POLITICS] as PoliticsState);
  return [
    ...asked('peace', state.offers).map((from) => offer('peace', from)),
    ...asked('ally', state.proposals).map((from) => {
      const wars = sharedWars(state, me, from, powers);
      return { ...offer('ally', from), wars: { theirs: wars.filter((w) => w.power === from).map((w) => w.to), mine: wars.filter((w) => w.power === me).map((w) => w.to) } };
    }),
  ];
}
