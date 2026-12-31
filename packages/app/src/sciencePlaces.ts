// Левая половина «Науки»: цель с путём к ней и места проектов — вклад, шанс, самое долгое число ходов и помощь тех, кто науку уже знает.
import { TECHS, TECH_IDS, PROJECTS, type TechId } from '@imp/rules/content';
import { placesOf } from '@imp/rules/modules/technology';
import { turnsWord } from './cellFacts.ts';
import { button, el } from './dom.ts';
import { titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { checkResearch, mostOf, researchPlanOf, stepOf } from './researchOrders.ts';
import { goalPath, onWay, pathAround } from './sciencePath.ts';
import { cost, flags, lens, lessSign, price, nameOf, type ScienceScene } from './scienceParts.ts';
import type { Project } from './scienceSum.ts';
import { heading, named } from './shellParts.ts';
import { techPicture } from './techFace.ts';
import { gives } from './techText.ts';

const cross = (say: string, go: () => void): HTMLElement => named(button('×', go, 'sh-x sci-x'), say);

export function goalCard(scene: ScienceScene): HTMLElement {
  const { goal } = scene;
  if (!goal) {
    return el('div', { className: 'sci-goal empty' }, el('i', { className: 'sci-mark', textContent: '⚑' }),
      el('p', {}, el('b', { textContent: scene.auto ? 'Цель выбирает страна' : 'Цель не выбрана' }), el('small', { textContent: 'Нажмите ⚑ у любой науки' })));
  }
  const { before } = pathAround(goal, scene.known, scene.overseas);
  const left = before.length;
  const face = named(button('', () => scene.look(goal), 'sci-body'), nameOf(goal));
  face.append(techPicture(goal), el('span', { className: 'sci-say' }, el('b', { textContent: nameOf(goal) }), el('span', { textContent: titled(gives(goal)) }), el('small', { textContent: left ? `сперва «${nameOf(before[0]!)}»${left > 1 ? ` и ещё ${left - 1}` : ''}` : scene.state(goal) === 'going' ? 'изучается' : 'можно изучать' })), cost(scene, goal));
  return el('div', { className: 'sci-goal' }, face, el('div', { className: 'sci-two' }, cross('Снять цель', () => scene.aim(goal)), lens(scene, goal)), goalPath(scene, goal, 7));
}

/** Полоса: накоплено и прибавка хода; полная — две цены, открытие наверняка (У8). */
function bar({ was, of, gain }: Project): HTMLElement {
  const [done, will] = [el('i'), el('u')];
  done.style.width = `${(was * 100) / of}%`;
  will.style.width = `${Math.min(100, ((was + gain) * 100) / of)}%`;
  return named(el('span', { className: 'sci-bar' }, will, done), `Накоплено ${was} из ${of}, за ход +${gain}`);
}

/** `short` — для телефона, в одну строку. */
export const forecast = ({ chance, turns, pay }: Project, short = false): string => (turns === null ? 'стоит: нет вклада' : turns === 1 ? `откроется в этот ход${short || !pay ? '' : ` за ${pay}`}` : `шанс ${chance}% · ${short ? '≤' : 'самое долгое'} ${turnsWord(turns)}`);

/** «‹ деньги за ход ›». */
function pay(scene: ScienceScene, id: TechId, money: number): HTMLElement {
  const step = stepOf(id);
  const arrow = (text: string, to: number, can: boolean): HTMLElement => {
    const b = named(button(text, () => scene.put(id, to), 'sci-arrow'), `${to < money ? 'Меньше' : 'Больше'} на ${nameOf(id)}: ${to}`);
    b.disabled = !can;
    return b;
  };
  const more = money + step <= mostOf(id) && checkResearch(scene.seen, scene.draft, scene.me, id, money + step).ok;
  return el('div', { className: 'sci-pay' }, arrow('‹', Math.max(0, money - step), money > 0), named(el('b', { textContent: String(money) }), `Вклад за ход: ${money} из ${mostOf(id)}`), arrow('›', money + step, more));
}

function place(scene: ScienceScene, id: TechId, money: number): HTMLElement {
  const project = scene.project(id, money);
  const face = named(button('', () => scene.look(id), 'sci-body'), nameOf(id));
  face.append(techPicture(id), el('span', { className: 'sci-say' },
    el('b', onWay(scene, id) ? { className: 'sci-way', title: 'Ведёт к цели', textContent: nameOf(id) } : { textContent: nameOf(id) }), el('span', { className: 'sh-pc', textContent: titled(gives(id)) }), bar(project), ...['sh-pc', 'sh-ph'].map((look) => el('small', { className: project.turns !== null ? look : `${look} sci-idle`, textContent: forecast(project, look === 'sh-ph') }))));
  return el('div', { className: 'sci-place' }, face, el('div', { className: 'sci-money' }, pay(scene, id, money), el('small', { className: 'sci-help' }, price(scene, id), lessSign(scene, id), flags(scene, id))), el('div', { className: 'sci-two' }, cross(`Снять проект: ${nameOf(id)}`, () => scene.put(id, null)), lens(scene, id)));
}

/** Наука, которая добавит ещё место; все места открыты — `undefined`. */
const nextPlace = (scene: ScienceScene): TechId | undefined => TECH_IDS.find((id) => TECHS[id].slots > 0 && !scene.known.includes(id));

export function places(scene: ScienceScene): HTMLElement {
  const plan = Object.entries(researchPlanOf(scene.seen, scene.draft, scene.me)) as [TechId, number][];
  const [open, all] = [placesOf(scene.known), PROJECTS + TECH_IDS.reduce((sum, id) => sum + TECHS[id].slots, 0)];
  const rows = Array.from({ length: Math.max(all, plan.length) }, (_, i) => {
    const project = plan[i];
    if (project) return place(scene, ...project);
    if (i < open) return el('div', { className: 'sci-place empty' }, icon('Наука'), 'Свободно');
    const key = nextPlace(scene);
    const shut = key ? named(button('', () => scene.look(key), 'sci-place shut'), `Место откроет наука «${nameOf(key)}»`) : el('div', { className: 'sci-place shut' });
    if (key) shut.append(techPicture(key), `Ещё место откроет «${nameOf(key)}»`);
    return shut;
  });
  return el('div', { className: 'sci-places' }, ...rows);
}

/** Картуш со значком слева от слова, как в оригинале. */
export function signed(sign: HTMLElement, text: string): HTMLElement {
  const node = heading(text);
  node.classList.add('sci-hd');
  node.prepend(sign);
  return node;
}
