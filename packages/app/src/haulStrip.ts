// Полоса товара на «Перевозке»: клетка — одна единица. Зелёная едет по суше сама, синяя — морем, в трюме; пустая с синим краем ждёт в порту. Клеток много — они сливаются в сплошные куски.
// Касание или протяжка по полосе ставит, сколько везти; ‹ и › — по одному. Вся по суше — делить нечего, стрелок нет.
import { button, el } from './dom.ts';
import { isPc } from './fit.ts';
import type { HaulRow } from './haulRows.ts';
import { named } from './shellParts.ts';

export interface StripDeed {
  readonly name: string;
  /** Больше этого трюмов товару не дать. */
  readonly most: number;
  /** Везти морем `n`. */
  set(n: number): void;
  /** Столько не выйдет — сказать почему. */
  refuse(n: number): void;
  /** Пока тянут: сколько всего поедет. */
  preview(loaded: number): void;
}

export function haulStrip(row: HaulRow, deed: StripDeed): HTMLElement {
  const { land, waiting, loaded } = row;
  const sea = Array.from({ length: waiting }, (_, i) => el('i', { className: i < loaded ? 'sea' : 'port' }));
  const cells = el('span', { className: land + waiting > (isPc() ? 16 : 9) ? 'hl-cells dense' : 'hl-cells' }, ...Array.from({ length: land }, () => el('i', { className: 'land' })), ...sea);
  if (!waiting) return el('span', { className: 'hl-strip' }, cells);
  const paint = (n: number): void => (sea.forEach((c, i) => (c.className = i < n ? 'sea' : 'port')), deed.preview(n));
  /** Какая клетка моря под пальцем; левее их всех — 0. */
  const at = (x: number): number => {
    const [from, to] = [sea[0]!.getBoundingClientRect().left, sea.at(-1)!.getBoundingClientRect().right];
    return Math.max(0, Math.min(waiting, Math.ceil(((x - from) / (to - from)) * waiting)));
  };
  let start: number | null = null;
  let moved = false;
  cells.classList.add('can');
  cells.onpointerdown = (event) => {
    if (event.button) return;
    start = at(event.clientX);
    moved = false;
    cells.setPointerCapture(event.pointerId);
  };
  cells.onpointermove = (event) => {
    if (start === null) return;
    const n = at(event.clientX);
    if (n !== start) moved = true;
    if (moved) paint(Math.min(n, deed.most));
  };
  cells.onpointercancel = () => ((start = null), paint(loaded));
  cells.onpointerup = (event) => {
    if (start === null) return;
    const n = at(event.clientX);
    start = null;
    // Касание последней везомой клетки снимает её.
    const want = !moved && n > 0 && n === loaded ? n - 1 : n;
    const get = Math.min(want, deed.most);
    if (get !== loaded) return deed.set(get);
    paint(loaded);
    if (want > deed.most) deed.refuse(want);
  };
  const arrow = (sign: string, said: string, n: number, dead: boolean): HTMLButtonElement => {
    const b = named(button(sign, () => (n > deed.most ? deed.refuse(n) : deed.set(n)), 'hl-arrow'), `${deed.name}: ${said}`);
    b.disabled = dead;
    b.classList.toggle('stop', n > deed.most);
    return b;
  };
  return el('span', { className: 'hl-strip' }, arrow('‹', 'везти меньше', loaded - 1, loaded === 0), cells, arrow('›', 'везти больше', loaded + 1, loaded === waiting));
}
