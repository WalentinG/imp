// Глава летописи «Форт», кем его брать: составы войска по местам фигурами полков. Счёт — siegeRank.ts, вид — siege.css.
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import type { RegimentKind } from '@imp/rules/content';
import { picture } from './lorePicture.ts';
import { SCENES } from './loreScenes.ts';
import { PLANS, RIDERS, brokenWord, chanceWord, siegeRank, tryPlan, type Hired, type Place, type Plan, type Storm } from './siegeRank.ts';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const [EMPTY, HELD] = ['Пустой форт', 'В форте два полка'];

const army = ({ men }: Plan, kindOf: (arm: Plan['men'][number][0]) => RegimentKind): HTMLElement =>
  el('div', { className: 'sg-men', ariaHidden: 'true' }, ...men.flatMap(([arm, n]) => Array.from({ length: n }, () => figure('regiments', kindOf(arm)))));

const verdict = (title: string, storm: Storm): HTMLElement =>
  el('p', { className: storm.chance >= 65 ? 'sg-good' : storm.chance >= 35 ? '' : 'sg-bad' }, el('small', { textContent: title }), el('b', { textContent: chanceWord(storm) }), el('span', { textContent: brokenWord(storm) }));

/** `spare` — вид закрытого рода и наука, что его откроет. */
export function siegePage(hired: Hired, spare: (arm: Plan['men'][number][0]) => { of: RegimentKind; tech: string | null }): HTMLElement[] {
  const own = (arm: Plan['men'][number][0]): RegimentKind => hired(arm) ?? spare(arm).of;
  const row = (place: Place, i: number): HTMLElement =>
    el('li', {}, el('h3', {}, el('b', { textContent: `${ROMAN[i]}.` }), ` ${place.name}`), army(place, own), verdict(EMPTY, place.empty), verdict(HELD, place.held));
  const closed = PLANS.flatMap((plan) => {
    const shut = plan.men.find(([arm]) => !hired(arm));
    return shut ? [el('li', { className: 'sg-shut' }, el('h3', { textContent: plan.name }), army(plan, own), el('p', { className: 'sg-wide', textContent: `Откроет «${spare(shut[0]).tech}»` }))] : [];
  });
  const riders = tryPlan(RIDERS, hired);
  const line = own('lineInfantry');
  return [
    el('div', { className: 'sg-head', ariaHidden: 'true' }, el('div', {}, picture(line, SCENES.fortEmpty), el('b', { textContent: EMPTY })), el('div', {}, picture(line, SCENES.fortHeld), el('b', { textContent: HELD }))),
    el('ol', {}, ...siegeRank(hired).map(row), ...closed,
      // Конница с ружьями когда-нибудь и возьмёт — тогда строка врать не станет.
      riders && Math.max(riders.empty.chance, riders.held.chance) < 5 && el('li', { className: 'sg-riders' }, el('h3', { textContent: RIDERS.name }), army(RIDERS, own), el('p', { className: 'sg-wide sg-bad', textContent: 'Стен не берёт, пока нет пролома' }))),
  ];
}
