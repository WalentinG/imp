// Части кладовой «Еда»: табличка, полки с ярлыками, едоки и привоз. Числа приходят готовыми.
import { turnsWord } from './cellFacts.ts';
import { el } from './dom.ts';
import type { ArtGroup } from './economyArt.ts';
import { figure } from './economyParts.ts';
import type { FoodBudget } from './foodBudget.ts';
import type { Luxury } from './foodLands.ts';
import { word } from './words.ts';

/** Главное одной строкой: на сколько ходов хватит еды. Мало — красным. */
export function plaque({ lasts, net }: FoodBudget): HTMLElement {
  const text = lasts === null ? (net > 0 ? 'Еда прибывает' : 'Еды хватает') : lasts === 0 ? 'Еды не хватит' : `Еды на ${turnsWord(lasts)}`;
  return el('div', { className: 'f-plaque' }, el('h3', { className: lasts !== null && lasts <= FEW ? 'bad' : '', textContent: text }));
}
/** Столько ходов и меньше — пора беспокоиться. */
const FEW = 3;

/** Товар на полке: картинка и ярлык с числом; `note` — мелко под ним. Пусто — бледный. */
const ware = (good: string, n: number, note = '', bad = false): HTMLElement =>
  el('div', { className: `f-ware${n ? '' : ' zero'}`, role: 'img', ariaLabel: `${word('good', good)}: ${n}${note ? `, ${note}` : ''}` },
    figure('goods', good), el('span', { className: 'f-tag' }, el('b', { textContent: String(n) }), note !== '' && el('small', { className: bad ? 'bad' : '', textContent: note })));

/** Еда — один запас на троих: числа складываются, итог — на табличке. */
export const foodShelf = ({ rows }: FoodBudget): HTMLElement => el('div', { className: 'f-shelf' }, ...rows.map((r) => ware(r.good, r.stock)));

/** Что будет с роскошью: красное — когда кто-то останется без всякой (Е10) или своя вот-вот кончится. */
function fate(l: Luxury): readonly [text: string, bad: boolean] {
  if (l.sick) return [`не хватит ${l.sick}`, true];
  if (!l.need && !l.eaten) return ['', false];
  if (l.helped) return ['берут другую', false];
  if (l.lasts === null) return [l.net > 0 ? 'прибывает' : 'хватает', false];
  return [`на ${turnsWord(l.lasts)}`, l.lasts <= FEW];
}

/** Роскошь: её едят только обученные. */
export const luxuryShelf = (rows: readonly Luxury[]): HTMLElement => el('div', { className: 'f-shelf fine' }, ...rows.map((l) => ware(l.good, l.stock, ...fate(l))));

export interface Eater { readonly group: ArtGroup; readonly kind: string; readonly n: number }
const NAME: Readonly<Partial<Record<ArtGroup, 'worker' | 'ship' | 'regiment'>>> = { workers: 'worker', ships: 'ship', regiments: 'regiment' };

/** «Едят 16»: по фигуре на вид с числом. */
export const crowd = (need: number, all: readonly Eater[]): HTMLElement => el('section', { className: 'f-crowd' },
  el('h4', {}, 'Едят ', el('b', { textContent: String(need) })),
  el('div', {}, ...all.map(({ group, kind, n }) => el('span', { className: group, role: 'img', ariaLabel: `${word(NAME[group]!, kind)}: ${n}` }, figure(group, kind, group === 'ships' ? 'ship:merchant' : 'arm:lineInfantry'), el('b', { textContent: String(n) })))));

/** «Привезут 6»: груз этого хода по видам еды. */
export const cargo = ({ rows, coming }: FoodBudget): HTMLElement => el('section', { className: 'f-cargo' },
  el('h4', {}, 'Привезут ', el('b', { textContent: String(coming) })),
  coming > 0 && el('div', {}, ...rows.filter((r) => r.coming).map((r) => el('span', { role: 'img', ariaLabel: `${word('good', r.good)}: ${r.coming}` }, figure('goods', r.good), el('b', { textContent: String(r.coming) })))));
