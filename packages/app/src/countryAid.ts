// «Страны»: помощь малой стране или племени — мешок, ползунок по суммам подарка, сумма и сколько отношений она даёт.
import { GIFTS } from '@imp/rules/content';
import { GIFT_STEPS, aidPlanOf, checkAid, withAid } from './countryOrders.ts';
import { sign, type Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { plain } from './orderWords.ts';

export function aidRow(scene: Scene, country: string): HTMLElement {
  const { seen, draft, me } = scene;
  const at = Math.max(0, GIFT_STEPS.indexOf(aidPlanOf(seen, draft, me)[country] ?? 0));
  const last = GIFT_STEPS.length - 1;
  const bar = el('input', { className: 'slide', type: 'range', min: '0', max: String(last), step: '1', value: String(at), title: 'Помощь за ход', ariaLabel: 'Помощь за ход' });
  const [sum, gain] = [el('b'), el('b', { className: 'gain' })];
  const show = (step: number): void => {
    const money = GIFT_STEPS[step]!;
    bar.value = String(step);
    bar.style.setProperty('--f', `${(step * 100) / last}%`);
    bar.ariaValueText = String(money);
    sum.textContent = String(money);
    gain.textContent = money ? `+${GIFTS.get(money)}` : '';
  };
  show(at);
  bar.oninput = () => {
    // Убавить можно всегда; прибавить — пока движок согласен.
    let step = Number(bar.value);
    let why = '';
    for (; step > at; step--) {
      const verdict = checkAid(seen, draft, me, country, GIFT_STEPS[step]!);
      if (verdict.ok) break;
      why = plain(verdict.reason);
    }
    scene.say(why);
    show(step);
  };
  bar.onchange = () => Number(bar.value) !== at && scene.set(withAid(seen, draft, me, country, GIFT_STEPS[Number(bar.value)]!));
  return el('label', { className: 'aid' }, sign('aid'), bar, sum, gain);
}
