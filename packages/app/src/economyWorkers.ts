// «Хозяйство», «Рабочие»: четыре фигуры — сколько их и сколько труда даёт каждая; ниже приём и обучение.
import { WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { TECHNOLOGY, trainingOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import { fits, leftOf, priceOf, pupilOf } from './economyLimits.ts';
import { countOf, industry, withCount, type Line } from './economyOrders.ts';
import { figure, price, science, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';
import { stepper } from './stepper.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

export function workers(scene: Scene): HTMLElement[] {
  const { seen, me, draft } = scene;

  const people = WORKER_LEVELS.map((level) => {
    const { total, sick } = industry(seen).workers[me]![level];
    const name = `${word('worker', level)}: ${total}, труд каждого ${WORKERS[level].labor}${sick ? `, больных ${sick}` : ''}`;
    return el('div', { className: total ? 'who-is' : 'who-is none', role: 'img', title: name, ariaLabel: name },
      figure('workers', level),
      el('b', {}, String(total), sick > 0 && el('small', {}, figure('workers', 'sick'), String(sick))),
      el('span', {}, icon('work'), String(WORKERS[level].labor)));
  });

  const rows = WORKER_LEVELS.map((level, i) => {
    const line: Line = i ? { order: 'train', of: level } : { order: 'recruit', of: '' };
    const name = `${i ? 'обучить' : 'принять'}: ${word('worker', level)}`;
    const open = !i || trainingOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, level);
    // Учить некого — в цене красным тот, кого не хватает.
    const pupil = i && open && leftOf(seen, draft, me, pupilOf(level)) < 1 ? { [pupilOf(level)]: 1 } : {};
    return el('div', { className: 'take' },
      el('span', { className: 'who-to', role: 'img', title: name, ariaLabel: name }, icon(level)),
      price(scene, { ...priceOf(line), ...pupil }, open),
      open ? stepper(countOf(seen, draft, me, line), (n) => fits(seen, draft, me, line, n), (n) => scene.set(withCount(seen, draft, me, line, n)), { name }) : science(techThat((t) => t.training === level)));
  });

  return [el('div', { className: 'people' }, ...people), el('div', {}, ...rows)];
}
