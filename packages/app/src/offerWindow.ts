// Окно предложений: после итога хода всплывает само, если игроку предложили мир, союз или империю. Карточка на предложение:
// флаг, кто и что, что будет; «Принять» кладёт ответный приказ в черновик, «Отказать» — снимает. Вход в империю — с подтверждением.
import { el } from './dom.ts';
import type { Party } from './party.ts';
import { answered, offersTo, type Offer, type OfferKind } from './offers.ts';
import { play } from './soundPlayer.ts';
import { signOf, flagImg } from './signView.ts';
import { powerName } from './words.ts';

const SAY: Readonly<Record<OfferKind, readonly [what: string, after: string, sign: string]>> = {
  peace: ['предлагает мир', 'Примете — война кончится в конце этого хода, атаки на неё отменятся.', 'deed:peace'],
  ally: ['предлагает союз', 'Примете — союз в конце хода. Союзник может позвать вас на войну: не ответите — союз кончится.', 'deed:ally'],
  union: ['зовёт вас в империю', 'Примете — ваша держава станет её частью, и партия для вас кончится.', 'deed:join'],
};

/** `draft` — записать черновик и вернуть партию с ним. Нечего предложить — `null`. */
export function offerWindow(party: Party, draft: (next: Party['draft']) => Party): HTMLElement | null {
  if (!offersTo(party).length) return null;
  let now = party;
  /** Империя: первое касание спрашивает ещё раз. */
  const sure = new Set<string>();
  const list = el('div', { className: 'o-list' });
  const close = (): void => veil.remove();
  const card = (offer: Offer): HTMLElement => {
    const [what, after, sign] = SAY[offer.kind];
    const key = `${offer.kind}:${offer.from}`;
    const answer = (yes: boolean): void => {
      if (yes && offer.kind === 'union' && !offer.taken && !sure.has(key)) return (sure.add(key), render());
      play(yes ? (offer.kind === 'peace' ? 'peace' : 'seal') : 'cancel');
      now = draft(answered(now.draft, now.me, offer, yes));
      render();
    };
    const no = el('button', { type: 'button', className: `begin${offer.taken ? '' : ' on'}`, textContent: offer.taken ? 'Отказать' : 'Отказано', onclick: () => answer(false) });
    const yes = el('button', { type: 'button', className: `begin main${offer.taken ? ' on' : ''}${offer.kind === 'union' ? ' grave' : ''}`, textContent: offer.taken ? 'Принято ✓' : sure.has(key) ? 'Точно войти?' : 'Принять', disabled: !offer.verdict.ok && !offer.taken, onclick: () => answer(true) });
    return el('div', { className: `o-card ${offer.kind}${offer.taken ? ' taken' : ''}` },
      el('span', { className: 'o-flag' }, flagImg(offer.from), el('i', {}, signOf(sign))),
      el('div', { className: 'o-say' }, el('b', { textContent: `${powerName(offer.from)} ${what}` }), el('p', { textContent: offer.verdict.ok || offer.taken ? after : `Принять нельзя: ${offer.verdict.ok ? '' : offer.verdict.reason}` })),
      el('div', { className: 'o-act' }, no, yes));
  };
  const render = (): void => void list.replaceChildren(...offersTo(now).map(card));
  render();
  const sheet = el('div', { className: 'sheet', role: 'dialog', ariaLabel: 'Предложения держав' },
    el('h3', { textContent: 'Вам предлагают' }),
    list,
    el('p', { className: 'o-note', textContent: 'Не ответите — это отказ. Ответ можно изменить до конца хода на экране «Страны».' }),
    el('div', { className: 'b-go' }, el('button', { type: 'button', className: 'begin main', textContent: 'Готово', onclick: close })));
  const veil = el('div', { className: 'battle offers' }, sheet);
  return veil;
}
