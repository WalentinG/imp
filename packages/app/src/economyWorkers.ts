// «Хозяйство», раздел «Рабочие»: сколько их на каждом уровне, труд, больные; под крестьянином — приём, под остальными — обучение на этот уровень.
import { WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { TECHNOLOGY, trainingOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import { amount, card, counter, locked, picture, recipe, type Scene } from './economyCards.ts';
import { industry } from './economyOrders.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

export function workers(scene: Scene): HTMLElement[] {
  const { seen, me } = scene;
  return WORKER_LEVELS.map((level, i) => {
    const { total, sick } = industry(seen).workers[me]![level];
    const { labor, cost } = WORKERS[level];
    const from = WORKER_LEVELS[i - 1];
    const open = !from || trainingOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, level);
    const ill = el('span', { className: `amt${sick ? ' bad' : ' none'}`, title: `больных: ${sick}` }, picture('workers', 'sick'), el('b', { textContent: String(sick) }), ' больных');
    const job = el('div', { className: 'job' },
      el('h5', {}, picture('workers', from ? 'train' : 'recruit'), from ? 'Обучить' : 'Принять'),
      recipe(from ? { [from]: 1, ...cost } : { ...cost }, level),
      ...(open ? counter(scene, from ? { order: 'train', of: level } : { order: 'recruit', of: '' }) : [locked(techThat((t) => t.training === level))]));
    return card(picture('workers', level), word('worker', level),
      el('p', { className: 'crew' }, el('b', { className: 'total', textContent: String(total) }), amount('labor', `по ${labor}`), ill), job);
  });
}
