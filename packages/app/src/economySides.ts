// Левый свиток «Хозяйства», общий для всех пяти разделов: труд, рабочие по уровням, больные и умершие от голода. Правый — `needSide.ts`. На телефоне те же узлы стоят строками под содержимым. Числа — из партии. Вид — economy.css.
import type { GameEvent } from '@imp/rules';
import { WORKERS, WORKER_LEVELS, type WorkerLevel } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { labor } from './economyNeeds.ts';
import { industry } from './economyOrders.ts';
import { figure, titled, type Scene } from './economyParts.ts';
import { foodPast } from './foodBudget.ts';
import { icon } from './icons.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

/** Рабочие: фигура и число, касание ведёт в «Рабочие»; `man` — кого там смотрят. Больных и умерших видно, только если они есть. */
export function crewSide({ seen, me, draft }: Scene, events: readonly GameEvent[], man: string | undefined, open: (level: WorkerLevel) => void, first: HTMLElement | false): HTMLElement {
  const workers = industry(seen).workers[me]!;
  const sick = WORKER_LEVELS.reduce((n, level) => n + workers[level].sick, 0);
  const { died } = foodPast(events, me);
  return el('div', { className: 'ec-crew' }, first,
    ...WORKER_LEVELS.map((level) => {
      const total = Math.max(0, leftOf(seen, draft, me, level));
      return named(el('button', { type: 'button', className: ['ec-man', !total && 'zero', level === man && 'on'].filter(Boolean).join(' '), onclick: () => open(level) }, figure('workers', level), el('b', { textContent: String(total) })),
        `${titled(word('worker', level))}: ${total}, труд каждого ${WORKERS[level].labor}`);
    }),
    (sick > 0 || died > 0) && el('div', { className: 'ec-woe' },
      sick > 0 && named(el('span', { role: 'img' }, figure('workers', 'sick'), el('b', { textContent: String(sick) })), `Больны и не работают: ${sick}`),
      died > 0 && named(el('span', { role: 'img' }, el('i', { className: 'cross', textContent: '†' }), el('b', { textContent: String(died) })), `Умерло от голода в прошлый ход: ${died}`)));
}

/** Свободный труд: сколько осталось и сколько всего; меньше нуля — план просит лишнее. */
export const freeLabor = ({ seen, me }: Scene, draft: Draft): { free: number; have: number } => {
  const { have, asked } = labor(seen, draft, me);
  return { free: have - asked, have };
};

/** Труд над рабочими, как в оригинале: «осталось / всего». Перерисовывается, пока ведут по шкале. */
export function showLabor(node: HTMLElement, scene: Scene, draft: Draft): void {
  const { free, have } = freeLabor(scene, draft);
  const said = String(free).replace('-', '−');
  named(node, `Свободный труд: ${said} из ${have}`).classList.toggle('bad', free < 0);
  fill(node, icon('work'), el('b', { textContent: `${said} / ${have}` }));
}
