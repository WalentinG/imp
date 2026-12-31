// Предложения держав — по одному, во весь экран, как в Imperialism II: в медальоне флаг пришедшего, посередине вопрос, по бокам печати «Отказать» и «Принять»,
// ниже карта с его землёй. Мира просят и союз предлагают посреди хода, до боёв (`truce.ts`); империя и вызов — после хода, до итога. «Принять» кладёт ответный приказ в черновик (`offers.ts`). Вид — offer.css.
import { atlasView } from './atlasView.ts';
import { many } from './countryFacts.ts';
import { ordered } from './countryOrders.ts';
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import { isPc } from './fit.ts';
import { answered, type Offer, type OfferKind } from './offers.ts';
import type { Party } from './party.ts';
import { shell } from './shell.ts';
import { flagImg, signOf } from './signView.ts';
import { play } from './soundPlayer.ts';
import { standing } from './standing.ts';
import { landColor } from './standingView.ts';
import { powerName } from './words.ts';

interface Say { readonly head: string; readonly after: (o: Offer) => string; readonly sign: string; readonly yes: string; readonly role: string }
const list = (powers: readonly string[]): string => powers.map(powerName).join(', ');
/** Ы34: чьи войны станут общими; войн нет — чем союз обязывает. */
function allied({ wars }: Offer): string {
  const lines = [wars?.theirs.length && `Сразу вступит в вашу войну. Враги: ${list(wars.theirs)}.`, wars?.mine.length && `Вы вступите в её войну. Враги: ${list(wars.mine)}.`].filter(Boolean);
  return lines.join(' ') || 'Нападут на неё — позовёт вас на войну. Не придёте — союз кончится.';
}
const SAY: Readonly<Record<OfferKind, Say>> = {
  peace: { head: 'просит мира', after: () => 'Согласитесь — война кончится сейчас же, все атаки отменятся.', sign: 'deed:peace', yes: 'Принять', role: 'враг' },
  ally: { head: 'предлагает союз', after: allied, sign: 'deed:ally', yes: 'Принять', role: 'сосед' },
  union: { head: 'зовёт вас в империю', after: () => 'Ваша держава станет её частью, и партия для вас кончится.', sign: 'deed:join', yes: 'Принять', role: 'держава' },
  call: { head: 'зовёт на войну', after: (o) => `Враг — ${powerName(o.to)}. Откажете — союз кончится, и все станут относиться к вам хуже: −30.`, sign: 'deed:war', yes: 'Вступить', role: 'союзник' },
};

/** `draft` — записать черновик и вернуть партию с ним; `done` — отвечено на всё. Нечего предложить — `null`. */
export function offerScreen(party: Party, all: readonly Offer[], draft: (next: Party['draft']) => Party, done: () => void): HTMLElement | null {
  // Чего принять уже нельзя, не спрашивают, как и о том, что уже принято.
  const offers = all.filter((o) => !o.taken && o.verdict.ok);
  if (!offers.length) return null;
  const view = shell('offer sh-premium', null);
  const atlas = atlasView();
  const seen = seenOf(party);
  const held = new Map(standing(party).powers.map((p) => [p.id as string, p.held]));
  let now = party;
  let n = 0;
  /** Империя кончает партию: первое касание печати спрашивает ещё раз. */
  let sure = false;

  const answer = (yes: boolean): void => {
    const offer = offers[n]!;
    if (yes && offer.kind === 'union' && !sure) return ((sure = true), show());
    play(yes ? (offer.kind === 'peace' ? 'peace' : offer.kind === 'call' ? 'horn' : 'seal') : 'cancel');
    now = draft(answered(now.draft, now.me, { ...offer, taken: ordered(now.draft, now.me, offer.order, offer.to) }, yes));
    sure = false;
    if (++n < offers.length) return show();
    view.root.remove();
    done();
  };
  const side = (id: string, role: string): HTMLElement => el('div', { className: 'of-side' }, flagImg(id), el('b', { textContent: powerName(id) }), el('span', { textContent: many(held.get(id) ?? 0, ['область', 'области', 'областей']) }), el('small', { textContent: role }));
  const seal = (text: string, yes: boolean): HTMLElement => el('button', { type: 'button', className: `of-seal ${yes ? 'yes' : 'no'}`, textContent: text, onclick: () => answer(yes) });

  function show(): void {
    const offer = offers[n]!;
    const { head, after, sign, yes, role } = SAY[offer.kind];
    const other = offer.kind === 'call' ? side(offer.to, 'враг') : side(party.me, 'вы');
    const count = offers.length > 1 ? `${n + 1} из ${offers.length}` : '';
    const seals = [seal('Отказать', false), seal(sure ? 'Точно?' : yes, true)];
    const letter = el('div', { className: 'of-letter' },
      el('span', { className: 'of-medal' }, flagImg(offer.from), el('i', {}, signOf(sign))),
      isPc() && seals[0]!, el('div', { className: 'of-say' }, el('h2', { textContent: `${powerName(offer.from)} ${head}` }), el('p', { textContent: after(offer) }), count && el('small', { textContent: count })), isPc() && seals[1]!);
    view.show(now, {
      title: isPc() ? '' : 'Послание', hot: '', brief: '', top: letter, topLook: 'plate',
      left: [side(offer.from, role)], right: [other],
      page: el('div', { className: 'of-page' }, el('div', { className: 'c-map' }, atlas.root), !isPc() && el('div', { className: 'of-seals' }, ...seals)),
    });
    atlas.show({ seen, me: party.me, world: 'both', picked: offer.from, color: landColor(seen) });
  }
  show();
  return view.root;
}
