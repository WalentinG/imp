// Глава летописи «Форт»: сколько орудий и полков нужно на форт каждого уровня. Счёт — siegeRank.ts, вид — siege.css.
import type { Arm, RegimentKind } from '@imp/rules/content';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { picture } from './lorePicture.ts';
import { SCENES } from './loreScenes.ts';
import { LEVELS, PLANS, siegeRank, type Answer, type Hired, type Men, type Place } from './siegeRank.ts';

const ROMAN = ['I', 'II', 'III'];
const WORD = { siege: 'осадой', never: 'не взять' } as const;

/** `spare` — вид закрытого рода и наука, что его откроет. */
export function siegePage(hired: Hired, spare: (arm: Arm) => { of: RegimentKind; tech: string | null }): HTMLElement[] {
  const face = (arm: Arm): HTMLElement => figure('regiments', hired(arm) ?? spare(arm).of);
  const count = (men: Men): HTMLElement => el('b', { className: 'sg-men' }, ...men.map(([arm, n]) => el('span', {}, face(arm), String(n))));
  const small = (a: Answer): string => (typeof a === 'string' ? WORD[a] : a.men.map(([, n]) => n).join(' и '));
  const cell = ({ empty, held }: Place['forts'][number], i: number): HTMLElement =>
    el('div', { className: empty === 'never' ? 'sg-bad' : '' }, el('small', { className: 'sg-level', textContent: `Форт ${ROMAN[i]}` }),
      typeof empty === 'string' ? el('b', { textContent: WORD[empty] }) : count(empty.men),
      empty !== 'never' && el('small', { textContent: `с гарнизоном ${small(held)}` }));
  const rank = siegeRank(hired);
  const closed = PLANS.flatMap(({ name, arms }) => {
    const shut = arms.find((arm) => !hired(arm));
    return shut ? [el('li', { className: 'sg-shut' }, el('h3', {}, ...arms.map(face), el('span', { textContent: name })), el('p', { textContent: `Откроет «${spare(shut).tech}»` }))] : [];
  });
  const slow = rank.some(({ forts }) => forts.some(({ empty, held }) => empty === 'siege' || held === 'siege'));
  return [
    el('div', { className: 'sg-head', ariaHidden: 'true' }, ...LEVELS.map((level, i) => el('div', {}, picture(hired('lineInfantry') ?? spare('lineInfantry').of, SCENES[`fort${level}`]), el('b', { textContent: `Форт ${ROMAN[i]}` })))),
    el('ol', {}, ...rank.map(({ plan, forts }) => el('li', {}, el('h3', {}, ...plan.arms.map(face), el('span', { textContent: plan.name })), ...forts.map(cell))), ...closed),
    el('div', { className: 'sg-notes' },
      el('p', {}, el('b', { textContent: 'На каждую пушку форта — своё орудие, а перед ним полки. ' }), 'Сбитая пушка рушит стену под собой: в дыру и входят.'),
      slow && el('p', {}, el('b', { textContent: 'Осадой — в несколько ходов. ' }), 'Десять полков с пушками сбивают форту уровень, даже если их отбили.')),
  ];
}
