// «Роспись довольствия» — кто что ест и на сколько за ход прибудет или убудет еды; запасов здесь нет. Лист, который управляющий двора подаёт правителю: слева едоки, чернильная скобка, справа что они едят; внизу подпись с росчерком, в углу герб державы бледными чернилами. Печати нет: сургуч в игре — кнопка. Еду — любую — едят все (Е1, Е2, Щ6, Ш7), роскошь — обученные, каждому уровню своя (Е8).
// Чего у державы нет, того нет и здесь. Сколько нужно в ход, показывает свиток `needSide.ts`.
import { FOODS, WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import type { ArtGroup } from './economyArt.ts';
import { figure } from './economyParts.ts';
import { industry } from './economyOrders.ts';
import type { Party } from './party.ts';
import { flagImg } from './signView.ts';
import { foodBudget } from './foodBudget.ts';
import { swapped, troopsOf, type Eater as Trooper } from './ration.ts';
import type { Draft } from './draft.ts';
import { turnsWord } from './unitCosts.ts';
import { word } from './words.ts';

interface Eater {
  readonly group: ArtGroup;
  readonly kind: string;
  readonly n: number;
  /** Еды не хватает: через сколько ходов без еды погибнет. */
  readonly turns?: number;
  /** Останется без еды. */
  readonly hungry?: boolean;
  /** Касание: не кормить его или, наоборот, накормить. */
  readonly tap?: () => void;
}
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

/** Итог по всей еде за ход: едокам годится любая, поэтому число одно. Минус — короткое тире: знака «−» в рукописном шрифте нет. */
const outcome = (n: number): HTMLElement => el('p', { className: `f-net${n < 0 ? ' less' : ''}` }, el('b', { textContent: n > 0 ? `+${n}` : n < 0 ? `–${-n}` : '0' }), ' за ход');

/** Едок с числом; когда еды не хватает — ещё и сколько ходов протянет, и касание меняет, кого кормить. */
function face({ group, kind, n, turns, hungry, tap }: Eater): HTMLElement {
  const name = `${word(NAME[group]!, kind)}: ${n}`;
  const inside = [el('span', { className: 'f-one' }, figure(group, kind, group === 'ships' ? 'ship:merchant' : 'arm:lineInfantry'), el('b', { textContent: String(n) })), turns !== undefined && el('small', { textContent: turnsWord(turns) })];
  const says = turns === undefined ? name : `${name}, ${hungry ? 'без еды, погибнет' : 'сыт, без еды погибнет'} через ${turnsWord(turns)}${tap ? `. ${hungry ? 'Накормить' : 'Не кормить'}` : ''}`;
  const className = `f-face${hungry ? ' out' : ''}`;
  return tap ? el('button', { type: 'button', className, title: says, ariaLabel: says, onclick: tap }, ...inside) : el('span', { className, role: 'img', title: says, ariaLabel: says }, ...inside);
}

/** Этот набор едоков ест это; из нескольких товаров годится любой. `net` — на сколько за ход станет больше или меньше их всех вместе. */
const row = (who: readonly Eater[], goods: readonly string[], link: HTMLElement, net?: number): HTMLElement => el('div', { className: 'f-row' },
  el('div', { className: 'f-who' }, ...who.map(face)),
  link,
  el('div', { className: 'f-what' }, ...goods.map((good) => el('span', {}, figure('goods', good), el('small', { textContent: word('good', good) }))),
    net !== undefined && outcome(net)));

/** Корабли и полки по видам, в порядке встречи. Еды не хватает — ещё и по тому, сколько протянут; голодные в конце. */
function tally(troops: readonly Trooper[], starving: readonly Trooper[], tap: ((id: string) => void) | null): Eater[] {
  const out = new Set(starving.map(({ id }) => id));
  const groups = new Map<string, Trooper[]>();
  for (const one of [...troops.filter(({ id }) => !out.has(id)), ...troops.filter(({ id }) => out.has(id))]) {
    const key = out.size ? `${one.kind}|${one.turns}|${out.has(one.id)}` : one.kind;
    groups.set(key, [...(groups.get(key) ?? []), one]);
  }
  return [...groups.values()].map((all) => {
    const { group, kind, turns, id } = all.at(-1)!;
    return { group, kind, n: all.length, ...(out.size && { turns, hungry: out.has(id), ...(tap && { tap: () => tap(id) }) }) };
  });
}

/** `setDraft` кладёт приказ в черновик и отдаёт новую партию. */
export function foodWindow(first: Party, setDraft: (next: Draft) => Party): HTMLElement {
  let party = first;
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() });
  const close = (): void => root.remove();
  root.onkeydown = (event) => event.key === 'Escape' && close();
  const draw = (): void => {
    root.replaceChildren(sheetOf(party, close, (next) => ((party = setDraft(next)), draw())));
  };
  draw();
  queueMicrotask(() => root.querySelector<HTMLElement>('.tree-close')?.focus());
  return root;
}

function sheetOf(party: Party, close: () => void, change: (next: Draft) => void): HTMLElement {
  const seen = seenOf(party);
  const { me } = party;
  const staff = industry(seen).workers[me]!;
  const workers: Eater[] = WORKER_LEVELS.map((level) => ({ group: 'workers' as const, kind: level, n: staff[level].total })).filter(({ n }) => n > 0);
  const fine = workers.flatMap((eater) => {
    const { luxury } = WORKERS[eater.kind as (typeof WORKER_LEVELS)[number]];
    return luxury ? [row([eater], [luxury], dash())] : [];
  });
  const { net, hungry, starving } = foodBudget(seen, party.draft, me);
  const troops = troopsOf(seen, party.draft, me);
  // Е5: рабочий без еды умирает сразу, поэтому рабочие едят первыми и в выборе не участвуют. Голодны все войска — выбирать не из кого.
  const choice = starving.length > 0 && starving.length < troops.length;
  const tap = choice ? (id: string): void => change(swapped(party.draft, me, troops, starving, id)) : null;
  const short = starving.length + hungry.workers;
  const shut = el('button', { type: 'button', className: 'sh-x tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const sheet = el('div', { className: 'sheet food', role: 'dialog', ariaModal: 'true', ariaLabel: 'Роспись довольствия: кто что ест' },
    arms(me), el('h3', { textContent: 'Роспись довольствия' }), el('p', { className: 'f-note', textContent: 'кто при дворе и в войске что ест' }), shut,
    row([...(short ? workers.map((w) => ({ ...w, turns: 1 })) : workers), ...tally(troops, starving, tap)], FOODS, brace(), net),
    short > 0 && el('p', { className: 'f-land less', textContent: `Останутся без еды: ${short}` }),
    short > 0 && el('p', { className: 'f-land f-hint', textContent: `Под каждым — сколько ходов протянет без еды.${choice ? ' Коснитесь, чтобы решить, кого не кормить.' : ''}` }),
    fine.length > 0 && el('div', { className: 'f-fine' }, ...fine),
    el('div', { className: 'f-sign' }, el('span', { textContent: 'Управляющий двора' }), flourish()));
  return sheet;
}
