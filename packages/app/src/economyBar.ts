// Полоса склада над разделами «Хозяйства»: казна, труд, крестьяне, товары. Чего не хватает на план и приказы — выделено и стоит первым.
import { GOODS, type Good } from '@imp/rules/content';
import { CREDIT, type CreditState } from '@imp/rules/modules/credit';
import { el } from './dom.ts';
import { lacking, amount, picture, type Scene } from './economyCards.ts';
import { labor, peasantsAsked, shelfOf, spending } from './economyNeeds.ts';
import { industry } from './economyOrders.ts';

export function stockBar({ seen, me, draft }: Scene): HTMLElement[] {
  const shelf = shelfOf(seen, me);
  const asked = spending(seen, draft, me);
  const short = lacking(seen, draft, me);
  const work = labor(seen, draft, me);
  const rate = (seen.state.modules[CREDIT] as CreditState)[me]?.rate;

  /** Плашка: число, под ним — сколько уйдёт; не хватает — «нужно N, есть M». */
  function chip(code: string, shown: number | string, note: string): HTMLElement {
    const gap = short.get(code);
    const node = amount(code, gap ? `нужно ${gap.need}` : shown, gap ? 'chip-s bad' : 'chip-s');
    node.append(el('small', { textContent: gap ? `есть ${gap.have}` : note }));
    return node;
  }
  const spent = (n: number | undefined): string => (n ? `−${n}` : '');
  const goods = GOODS.filter((good): good is Good => good !== 'money' && (shelf[good] > 0 || !!asked[good]));
  const wares = (good: Good): HTMLElement => chip(good, shelf[good], spent(asked[good]));

  return [
    picture('workshops', 'warehouse'),
    ...goods.filter((good) => short.has(good)).map(wares),
    chip('money', shelf.money, [spent(asked.money), shelf.limit > 0 && `долг до ${shelf.limit}${rate ? `, ${rate}%` : ''}`].filter(Boolean).join(' · ')),
    chip('labor', `${work.asked} / ${work.have}`, 'занято / есть'),
    chip('peasant', industry(seen).workers[me]!.peasant.total, spent(peasantsAsked(draft, me))),
    ...goods.filter((good) => !short.has(good)).map(wares),
  ];
}
