// «Рынок», выбранный товар: картинка, цена на мерной рейке, склад и одно число сделки: «−» продать, «+» купить.
import type { Game, PowerId } from '@imp/rules';
import { PRICE_LIMITS, START_PRICE, type TradeGood } from '@imp/rules/content';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { stepper } from './stepper.ts';
import { checkDeal, dealOf, trade, withDeal } from './tradeOrders.ts';
import { word } from './words.ts';

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
/** Причина отказа без кодов товаров. */
const plain = (reason: string): string => titled(reason.replace(/^заявок больше (\d+)$/, 'заявок на покупку уже $1').replace(/^на складе нет столько .*/, 'больше на складе нет').replace(/^[a-z][A-Za-z]*: \d+, а трюмов всего (\d+)$/, 'трюмов всего $1').replace(/[a-z][A-Za-z]*/g, (code) => `«${word('good', code)}»`));

export function dealCard({ seen, me, draft, set }: { seen: Game; me: PowerId; draft: Draft; set(next: Draft): void }, good: TradeGood): HTMLElement {
  const price = trade(seen).prices[good];
  const stock = shelfOf(seen, me)[good];
  const n = dealOf(seen, draft, me, good);
  const [low, high] = [START_PRICE[good] * PRICE_LIMITS.min, START_PRICE[good] * PRICE_LIMITS.max];
  const at = el('i');
  at.style.left = `${((price - low) * 100) / (high - low)}%`;
  const can = (to: number): boolean => checkDeal(seen, draft, me, good, to).ok;
  // Говорим только об упоре в ту сторону, куда число уже идёт; у нуля — если нельзя купить.
  const next = checkDeal(seen, draft, me, good, n < 0 ? n - 1 : n + 1);
  const why = next.ok ? null : next.reason;
  const scale = `цена ${price}: от ${low} до ${high}`;
  return el('article', { className: 'pick' },
    el('div', { className: 'face' }, figure('goods', good)),
    el('div', { className: 'say' },
      el('h3', { textContent: titled(word('good', good)) }),
      el('div', { className: 'pricing', title: scale, role: 'img', ariaLabel: scale }, icon('money'), el('b', { textContent: String(price) }), el('span', { className: 'rail' }, at)),
      el('div', { className: 'have' }, 'На складе', el('b', { textContent: n ? `${stock} → ${Math.max(0, stock + n)}` : String(stock) }))),
    el('div', { className: 'deal' },
      el('span', { className: n < 0 ? 'on' : '', textContent: 'Продать' }),
      stepper(n, can, (to) => set(withDeal(seen, draft, me, good, to)), { name: word('good', good), say: signed, less: can }),
      el('span', { className: n > 0 ? 'on' : '', textContent: 'Купить' })),
    el('p', { className: 'sum' }, n !== 0 && icon('money'), n !== 0 && el('b', { className: n > 0 ? 'bad' : 'gain', textContent: signed(-n * price) }), why && el('span', { className: 'soft', textContent: plain(why) })));
}
