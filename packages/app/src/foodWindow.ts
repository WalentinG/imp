// Окно «Кто что ест» — памятка без запасов и ходов: слева едоки фигурами с числом, справа что они едят. Еду — любую — едят все (Е1, Е2, Щ6, Ш7), роскошь — обученные, каждому уровню своя (Е8).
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
import { word } from './words.ts';

interface Eater { readonly group: ArtGroup; readonly kind: string; readonly n: number }
const NAME: Readonly<Partial<Record<ArtGroup, 'worker' | 'ship' | 'regiment'>>> = { workers: 'worker', ships: 'ship', regiments: 'regiment' };

/** Строка: этот набор едоков ест это; из нескольких товаров годится любой. */
const row = (who: readonly Eater[], goods: readonly string[]): HTMLElement => el('div', { className: 'f-row' },
  el('div', { className: 'f-who' }, ...who.map(({ group, kind, n }) => el('span', { role: 'img', ariaLabel: `${word(NAME[group]!, kind)}: ${n}` }, figure(group, kind, group === 'ships' ? 'ship:merchant' : 'arm:lineInfantry'), el('b', { textContent: String(n) })))),
  el('div', { className: 'f-what' }, ...goods.map((good) => el('span', {}, figure('goods', good), el('small', { textContent: word('good', good) })))));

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
    return luxury ? [row([eater], [luxury])] : [];
  });
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const sheet = el('div', { className: 'sheet sh-win food', role: 'dialog', ariaModal: 'true', ariaLabel: 'Кто что ест' },
    el('div', { className: 'f-plaque' }, el('h3', { textContent: 'Кто что ест' })), shut,
    row([...workers, ...tally('ships', (seen.state.modules[NAVY] as NavyState).ships.filter(mine)), ...tally('regiments', (seen.state.modules[ARMY] as ArmyState).regiments.filter(mine))], FOODS),
    fine.length > 0 && el('div', { className: 'f-fine' }, ...fine));
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return root;
}
