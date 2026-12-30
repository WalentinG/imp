// «Роспись довольствия» — кто что ест и на сколько за ход прибудет или убудет каждой еды; запасов здесь нет. Лист, который управляющий двора подаёт правителю: слева едоки, чернильная скобка, справа что они едят; внизу подпись с росчерком, в углу герб державы бледными чернилами. Печати нет: сургуч в игре — кнопка. Еду — любую — едят все (Е1, Е2, Щ6, Ш7), роскошь — обученные, каждому уровню своя (Е8).
// Чего у державы нет, того нет и здесь. Сколько нужно в ход, показывает свиток `needSide.ts`.
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { FOODS, WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import type { ArtGroup } from './economyArt.ts';
import { figure } from './economyParts.ts';
import { industry } from './economyOrders.ts';
import type { Party } from './party.ts';
import { flagImg } from './signView.ts';
import { EATERS, foodBudget, landFed } from './foodBudget.ts';
import { word } from './words.ts';

interface Eater { readonly group: ArtGroup; readonly kind: string; readonly n: number }
const NAME: Readonly<Partial<Record<ArtGroup, 'worker' | 'ship' | 'regiment'>>> = { workers: 'worker', ships: 'ship', regiments: 'regiment' };

/** Скобка и черта пером: набор едоков — его еда. */
const pen = (className: string, box: string, path: string): HTMLElement => {
  const node = el('i', { className, ariaHidden: 'true' });
  node.innerHTML = `<svg viewBox="${box}" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  return node;
};
const brace = (): HTMLElement => pen('f-brace', '0 0 30 140', 'M4 3C17 5 14 28 14 48C14 62 17 68 27 70C17 72 14 79 14 93C14 113 17 135 4 137');
/** Росчерк под подписью. */
const flourish = (): HTMLElement => pen('f-stroke', '0 0 260 40', 'M3 15C70 3 170 3 255 9C200 9 120 12 78 22C60 27 66 37 88 35C116 32 128 14 108 13C90 13 96 33 126 32C150 31 172 25 198 24');
/** Герб: флаг в щите. */
const arms = (id: string): HTMLElement => {
  const shield = pen('f-arms', '0 0 60 72', 'M3 3H57V38C57 54 44 64 30 70C16 64 3 54 3 38Z');
  shield.prepend(flagImg(id) ?? '');
  return shield;
};
const dash = (): HTMLElement => pen('f-dash', '0 0 40 10', 'M2 6C12 3 26 7 38 4');

/** Прибыло или убыло за ход; минус — короткое тире: знака «−» в рукописном шрифте нет. */
const change = (n: number): HTMLElement => el('b', { className: n < 0 ? 'less' : '', textContent: n > 0 ? `+${n}` : n < 0 ? `–${-n}` : '0' });

/** Этот набор едоков ест это; из нескольких товаров годится любой. `changes` — на сколько за ход изменится запас каждого. */
const row = (who: readonly Eater[], goods: readonly string[], link: HTMLElement, changes?: readonly number[]): HTMLElement => el('div', { className: 'f-row' },
  el('div', { className: 'f-who' }, ...who.map(({ group, kind, n }) => el('span', { role: 'img', ariaLabel: `${word(NAME[group]!, kind)}: ${n}` }, figure(group, kind, group === 'ships' ? 'ship:merchant' : 'arm:lineInfantry'), el('b', { textContent: String(n) })))),
  link,
  el('div', { className: 'f-what' }, ...goods.map((good, i) => el('span', {}, figure('goods', good), el('small', { textContent: word('good', good) }), !!changes && change(changes[i]!))),
    !!changes && el('em', { textContent: 'за ход' })));

/** Сколько каждого вида, в порядке встречи. */
function tally(group: ArtGroup, all: readonly { kind: string }[]): Eater[] {
  const count = new Map<string, number>();
  for (const { kind } of all) count.set(kind, (count.get(kind) ?? 0) + 1);
  return [...count].map(([kind, n]) => ({ group, kind, n }));
}

export function foodWindow(party: Party): HTMLElement {
  const seen = seenOf(party);
  const { me } = party;
  const mine = ({ owner }: { owner: string }): boolean => owner === me;
  const staff = industry(seen).workers[me]!;
  const workers: Eater[] = WORKER_LEVELS.map((level) => ({ group: 'workers' as const, kind: level, n: staff[level].total })).filter(({ n }) => n > 0);
  const fine = workers.flatMap((eater) => {
    const { luxury } = WORKERS[eater.kind as (typeof WORKER_LEVELS)[number]];
    return luxury ? [row([eater], [luxury], dash())] : [];
  });
  const free = landFed(seen, me);
  const { rows, hungry } = foodBudget(seen, party.draft, me);
  const starving = EATERS.reduce((n, eater) => n + hungry[eater], 0);
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'sh-x tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const sheet = el('div', { className: 'sheet food', role: 'dialog', ariaModal: 'true', ariaLabel: 'Роспись довольствия: кто что ест' },
    arms(me), el('h3', { textContent: 'Роспись довольствия' }), el('p', { className: 'f-note', textContent: 'кто при дворе и в войске что ест' }), shut,
    row([...workers, ...tally('ships', (seen.state.modules[NAVY] as NavyState).ships.filter(mine)), ...tally('regiments', (seen.state.modules[ARMY] as ArmyState).regiments.filter(mine))], FOODS, brace(), rows.map(({ stock, left }) => left - stock)),
    starving > 0 && el('p', { className: 'f-land less', textContent: `Останутся без еды: ${starving}` }),
    free > 0 && el('p', { className: 'f-land', textContent: `Области сами кормят рабочих: ${free}` }),
    fine.length > 0 && el('div', { className: 'f-fine' }, ...fine),
    el('div', { className: 'f-sign' }, el('span', { textContent: 'Управляющий двора' }), flourish()));
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return root;
}
