// «Страны»: помощь малой стране или племени — мешок, сумма подарка за ход с «−» и «+» и сколько отношений она даёт.
import { GIFTS } from '@imp/rules/content';
import { GIFT_STEPS, aidPlanOf, checkAid, withAid } from './countryOrders.ts';
import { sign, type Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { stepper } from './stepper.ts';

export function aidDeed({ seen, draft, me, set }: Scene, country: string): HTMLElement {
  const at = Math.max(0, GIFT_STEPS.indexOf(aidPlanOf(seen, draft, me)[country] ?? 0));
  const can = (step: number): boolean => step < GIFT_STEPS.length && checkAid(seen, draft, me, country, GIFT_STEPS[step]!).ok;
  const sum = GIFT_STEPS[at]!;
  return el('div', { className: `deed gift-deed eco${sum ? ' on' : ''}`, title: 'Помощь: подарок каждый ход, отношения растут' },
    sign('aid'),
    el('b', { textContent: 'Помощь' }),
    stepper(at, can, (step) => set(withAid(seen, draft, me, country, GIFT_STEPS[step]!)), { name: 'помощь за ход', say: (step) => String(GIFT_STEPS[step]) }),
    el('small', { textContent: sum ? `+${GIFTS.get(sum)} за ход` : `до +${GIFTS.get(GIFT_STEPS.at(-1)!)} за ход` }));
}
