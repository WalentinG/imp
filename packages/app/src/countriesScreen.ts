// Вкладка «Страны»: державы — области, война или мир, отношения; малые страны — отношения, представительство, помощь, чего не хватает для присоединения.
import type { Game } from '@imp/rules';
import { MISSION_COST } from '@imp/rules/content';
import { alliedWith, atWar, missionOf, relationOf, standingOf } from '@imp/rules/modules/diplomacy';
import { minorsLeft, playing, provincesHeld, type PoliticsState, POLITICS } from '@imp/rules/modules/politics';
import { button, el, fill } from './dom.ts';
import { check, seenOf, type Draft } from './draft.ts';
import { GIFT_STEPS, aidPlanOf, checkAid, countryOrder, diplomacy, joinGaps, ordered, toggled, withAid, type CountryOrder } from './countryOrders.ts';
import { plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { withTech } from './techText.ts';
import { powerName, word } from './words.ts';

export interface CountriesScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

const title = (text: string): HTMLElement => el('h3', { textContent: text });
const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });

export function countriesScreen(first: Party, actions: { draft(next: Draft): void }): CountriesScreen {
  const root = el('section', { className: 'pane' });

  function show(party: Party): void {
    const { me, draft } = party;
    const seen: Game = seenOf(party);
    const state = diplomacy(seen);
    const politics = seen.state.modules[POLITICS] as PoliticsState;
    const { settings } = seen.state;

    /** Кнопка ставит приказ и снимает его; у недоступной — причина из `check`. */
    function act(order: CountryOrder, country: string, label: string): HTMLButtonElement {
      const on = ordered(draft, me, order, country);
      const verdict = check(seen, countryOrder(me, order, country));
      const b = button(on ? `✓ ${label} — отменить` : verdict.ok ? label : `${label} — ${withTech(plain(verdict.reason), (t) => !!t.embassies)}`, () => actions.draft(toggled(draft, me, order, country)));
      b.disabled = !on && !verdict.ok;
      return b;
    }
    /** Война и мир: что из двух предложить, решает то, идёт ли война. */
    const warOrPeace = (country: string, offered: boolean): HTMLButtonElement =>
      atWar(state, me, country) ? act('peace', country, offered ? 'Принять мир' : 'Предложить мир') : act('war', country, 'Объявить войну');
    const block = (head: string, notes: readonly (string | false)[], ...buttons: (HTMLElement | false)[]): HTMLElement =>
      el('div', { className: 'country' }, el('p', {}, el('b', { textContent: head })), ...notes.filter((n): n is string => !!n).map((n) => line(n)), el('div', { className: 'acts' }, ...buttons));

    function power(other: string): HTMLElement {
      const offered = state.offers.some(([from, to]) => from === other && to === me);
      return block(powerName(other), [
        `областей ${provincesHeld(settings, politics, other)} · ${atWar(state, me, other) ? 'война' : 'мир'}${alliedWith(state, me, other) ? ' · союз' : ''} · отношения ${standingOf(state, me, other)}`,
        offered && 'Предлагает мир: согласие — свой приказ «мир».',
      ], warOrPeace(other, offered));
    }

    function minor(country: string): HTMLElement {
      const mission = missionOf(state, me, country);
      const gaps = joinGaps(seen, me, country).map(plain);
      const sum = aidPlanOf(seen, draft, me)[country] ?? 0;
      const at = GIFT_STEPS.indexOf(sum);
      const gift = (by: number): HTMLButtonElement => {
        const next = GIFT_STEPS[at + by];
        const verdict = next === undefined ? null : checkAid(seen, draft, me, country, next);
        const b = button(by > 0 ? (verdict && !verdict.ok ? `+ — ${plain(verdict.reason)}` : '+') : '−', () => next !== undefined && actions.draft(withAid(seen, draft, me, country, next)));
        b.disabled = !verdict?.ok;
        return b;
      };
      return block(powerName(country), [
        `отношения ${relationOf(state, me, country)} · ${mission ? word('mission', mission) : 'представительства нет'}${atWar(state, me, country) ? ' · война' : ''}`,
        gaps.length ? `Для присоединения не хватает: ${gaps.join('; ')}.` : 'Можно присоединить.',
      ],
        !mission && act('consulate', country, `Консульство за ${MISSION_COST.consulate.money}`),
        mission === 'consulate' && act('embassy', country, `Посольство за ${MISSION_COST.embassy.money}`),
        mission === 'embassy' && el('span', { className: 'acts' }, 'помощь за ход:', gift(-1), el('b', { textContent: String(sum) }), gift(1)),
        mission === 'embassy' && act('join', country, 'Присоединить'),
        warOrPeace(country, false));
    }

    const others = playing(seen.board, settings, politics).filter((p) => p !== me);
    const minors = minorsLeft(settings, politics);
    fill(root,
      line('Приказы уйдут в конце хода; до тех пор любой можно отменить той же кнопкой.', 'note'),
      title('Державы'),
      ...others.map(power),
      title('Малые страны'),
      ...minors.map(minor),
      minors.length === 0 && line('Независимых малых стран не осталось.', 'note'),
    );
  }

  show(first);
  return { root, show };
}
