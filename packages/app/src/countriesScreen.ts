// Вкладка «Страны»: державы — области, война или мир, отношения; малые страны — отношения, представительство, помощь, чего не хватает для присоединения.
import type { Game } from '@imp/rules';
import { MISSION_COST } from '@imp/rules/content';
import { alliedWith, atWar, missionOf, relationOf, standingOf } from '@imp/rules/modules/diplomacy';
import { playing, provincesHeld, type PoliticsState, POLITICS } from '@imp/rules/modules/politics';
import { button, el, fill } from './dom.ts';
import { check, seenOf, type Draft } from './draft.ts';
import { GIFT_STEPS, aidPlanOf, checkAid, countryOrder, diplomacy, joinGaps, ordered, toggled, withAid, type CountryOrder } from './countryOrders.ts';
import { icon } from './icons.ts';
import { plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { withTech } from './techText.ts';
import { realmsOf } from './tribes.ts';
import { powerName, word } from './words.ts';

export interface CountriesScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

const title = (text: string): HTMLElement => el('h3', { textContent: text });
const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });

export function countriesScreen(first: Party, actions: { draft(next: Draft): void }): CountriesScreen {
  const root = el('section', { className: 'pane' });
  /** Кому игрок собрался объявить войну: кнопка ждёт ответа «Точно?». С новым ходом вопрос снимается. */
  let asking: string | null = null;
  let turn: Game | null = null;

  function show(party: Party): void {
    if (party.game !== turn) asking = null;
    turn = party.game;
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
    const ask = (country: string | null): void => ((asking = country), show(party));
    /** Война — с вопросом; отменить уже стоящий приказ можно сразу. */
    function war(country: string): HTMLElement {
      const b = act('war', country, 'Объявить войну');
      if (b.disabled || ordered(draft, me, 'war', country)) return b;
      if (asking !== country) return button('Объявить войну', () => ask(country));
      const declare = (): void => ((asking = null), actions.draft(toggled(draft, me, 'war', country)));
      return el('span', { className: 'acts' }, button('Точно?', declare, 'danger'), button('Отмена', () => ask(null)));
    }
    /** Война и мир: что из двух предложить, решает то, идёт ли война. */
    const warOrPeace = (country: string, offered: boolean): HTMLElement =>
      atWar(state, me, country) ? act('peace', country, offered ? 'Принять мир' : 'Предложить мир') : war(country);
    const block = (head: string | HTMLElement, notes: readonly (string | false)[], ...buttons: (HTMLElement | false)[]): HTMLElement =>
      el('div', { className: 'country' }, el('p', {}, head instanceof HTMLElement ? head : el('b', { textContent: head })), ...notes.filter((n): n is string => !!n).map((n) => line(n)), el('div', { className: 'acts' }, ...buttons));

    function power(other: string): HTMLElement {
      const offered = state.offers.some(([from, to]) => from === other && to === me);
      return block(powerName(other), [
        `областей ${provincesHeld(settings, politics, other)} · ${atWar(state, me, other) ? 'война' : 'мир'}${alliedWith(state, me, other) ? ' · союз' : ''} · отношения ${standingOf(state, me, other)}`,
        offered && 'Предлагает мир: согласие — свой приказ «мир».',
      ], warOrPeace(other, offered));
    }

    /** Малая страна или независимое племя: племени войны не объявляют (Й16), и становится оно колонией (Й37). */
    function minor(country: string, tribe = false): HTMLElement {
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
      return block(el('span', {}, mission && icon(mission), el('b', { textContent: powerName(country) })), [
        `отношения ${relationOf(state, me, country)} · ${mission ? word('mission', mission) : 'представительства нет'}${atWar(state, me, country) ? ' · война' : ''}`,
        gaps.length ? `${tribe ? 'Чтобы стало колонией, не хватает' : 'Для присоединения не хватает'}: ${gaps.join('; ')}.` : tribe ? 'Можно сделать колонией.' : 'Можно присоединить.',
        tribe && 'Нападают без объявления войны: по карте, с кораблей — через высадку.',
      ],
        !mission && act('consulate', country, `Консульство за ${MISSION_COST.consulate.money}`),
        mission === 'consulate' && act('embassy', country, `Посольство за ${MISSION_COST.embassy.money}`),
        mission === 'embassy' && el('span', { className: 'acts' }, 'помощь за ход:', gift(-1), el('b', { textContent: String(sum) }), gift(1)),
        mission === 'embassy' && act('join', country, tribe ? 'Сделать колонией' : 'Присоединить'),
        !tribe && warOrPeace(country, false));
    }

    const colony = ({ tribe, host }: { tribe: string; host: string }): HTMLElement =>
      block(powerName(tribe), host === me
        ? ['Ваша колония. Сырьё предлагает сначала вам, прибыль с купленной там земли — вся ваша; вашим отрядам посольство не нужно.']
        : [`Колония, хозяин — ${powerName(host)}. Дел с ней нет; напасть можно, только воюя с хозяином.`]);

    const others = playing(seen.board, settings, politics).filter((p) => p !== me);
    const { minors, tribes, distant, colonies, overseas } = realmsOf(seen);
    fill(root,
      line('Приказы уйдут в конце хода; до тех пор любой можно отменить той же кнопкой.', 'note'),
      title('Державы'),
      ...others.map(power),
      title('Малые страны'),
      ...minors.map((id) => minor(id)),
      minors.length === 0 && line('Независимых малых стран не осталось.', 'note'),
      overseas && title('Племена Нового Света'),
      ...tribes.map((id) => minor(id, true)),
      ...distant.map((id) => block(powerName(id), ['Столица не открыта: дел с племенем пока нет.'])),
      overseas && tribes.length + distant.length === 0 && line('Независимых племён вы не знаете. Земли открывает корабль у берега и старатель на суше.', 'note'),
      colonies.length > 0 && title('Колонии'),
      ...colonies.map(colony),
    );
  }

  show(first);
  return { root, show };
}
