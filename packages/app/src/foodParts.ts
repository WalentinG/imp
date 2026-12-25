// Части окна «Еда»: едоки фигурами, общий запас с итогом, карточки роскоши и области. Числа приходят готовыми.
import { turnsWord } from './cellFacts.ts';
import { el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import type { FoodBudget } from './foodBudget.ts';
import type { FoodLand, Luxury } from './foodLands.ts';
import { word } from './words.ts';

const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const mood = (n: number): string => (n > 0 ? 'good' : n < 0 ? 'bad' : '');

/** Группа едоков: до шести — каждый фигурой, больше — по фигуре на вид с числом. Никого нет — нет и группы. */
export function eaters(name: string, kinds: readonly string[], draw: (kind: string) => HTMLElement, hungry: number): HTMLElement | false {
  const n = kinds.length;
  if (!n) return false;
  const pics = n <= 6 ? kinds.map(draw) : [...new Set(kinds)].map((kind) => el('span', { className: 'fw-kind' }, draw(kind), el('b', { textContent: `×${kinds.filter((k) => k === kind).length}` })));
  return el('div', { className: 'fwho', role: 'img', ariaLabel: `${name}: ${n}${hungry ? `, не хватит ${hungry}` : ''}` },
    el('span', { className: 'fw-pics' }, ...pics),
    el('small', {}, `${name} `, el('b', { textContent: String(n) }), hungry > 0 && el('em', { textContent: ` · не хватит ${hungry}` })));
}

/** Еда — один запас: три картинки с числом на складе и один итог на всех. */
export function stockRow(b: FoodBudget): HTMLElement {
  const stock = b.rows.reduce((n, r) => n + r.stock, 0);
  const need = b.mouths.workers + b.mouths.ships + b.mouths.regiments;
  const fate = b.net > 0 ? 'Запас растёт' : b.net === 0 ? 'Запас не тает' : b.lasts ? `Хватит на ${turnsWord(b.lasts)}` : 'Не хватит';
  return el('div', { className: 'fstock' },
    ...b.rows.map((r) => el('div', { className: `fs-one${r.stock ? '' : ' zero'}` }, figure('goods', r.good), el('b', { textContent: String(r.stock) }), el('small', { textContent: word('good', r.good) }))),
    el('div', { className: 'fs-all' }, el('b', { textContent: String(stock) }), el('small', { textContent: 'всего' })),
    el('div', { className: 'fs-sum' },
      el('b', { className: mood(b.net), textContent: `${signed(b.net)} за ход` }),
      el('strong', { className: b.lasts === 0 ? 'bad' : '', textContent: fate }),
      el('small', { textContent: `привезут ${b.coming} · ${b.lasts === 0 ? 'нужно' : 'съедят'} ${need}` })));
}

/** Что будет с роскошью: красное — только когда кто-то останется без всякой (Е10). */
function luxuryFate(l: Luxury): string {
  if (l.sick) return `Не хватит ${l.sick} — заболеют`;
  if (l.helped) return l.eaten ? 'Остальным — другая' : 'Берут другую роскошь';
  return l.net > 0 ? 'Запас растёт' : l.net === 0 ? 'Запас не тает' : `Хватит на ${turnsWord(l.lasts ?? 0)}`;
}

/** Почему роскошь уровня лежит без дела. */
const NOBODY: Readonly<Partial<Record<Luxury['level'], string>>> = { apprentice: 'учеников нет', journeyman: 'подмастерьев нет', master: 'мастеров нет' };

/** Роскошь по карточке на уровень; никто её не ест — бледная картинка и подпись, а обученных нет вовсе — одна подпись на всех. */
export function luxuryCards(rows: readonly Luxury[]): HTMLElement {
  if (!rows.some((l) => l.need || l.stock || l.gain))
    return el('div', { className: 'fluxs none' }, ...rows.map((l) => figure('goods', l.good)), el('small', { textContent: 'Обученных рабочих нет — пока не нужна' }));
  return el('div', { className: 'fluxs' }, ...rows.map((l) => {
    const idle = !l.need && !l.eaten;
    return el('div', { className: `flux${idle ? ' idle' : ''}` },
      figure('goods', l.good),
      el('div', { className: 'fx-main' },
        el('span', { className: 'fx-n' }, (!idle || l.stock > 0) && el('b', { textContent: String(l.stock) }), el('small', { textContent: word('good', l.good) })),
        idle ? el('small', { textContent: NOBODY[l.level] ?? '' })
          : el('span', { className: `fx-net ${l.sick || !l.helped ? mood(l.net) : ''}`, textContent: l.net ? `${signed(l.net)} за ход` : '' }),
        !idle && el('small', { className: l.sick ? 'bad' : '', textContent: luxuryFate(l) })),
      l.need > 0 && el('div', { className: 'fx-who', role: 'img', ariaLabel: `${word('worker', l.level)}: ${l.need}` }, figure('workers', l.level), el('b', { textContent: `×${l.need}` }), el('small', { textContent: word('worker', l.level) })));
  }));
}

/** Область: имя и еда, что с неё довезут. */
export const landChip = (land: FoodLand): HTMLElement =>
  el('span', { className: 'fland' }, el('b', { textContent: land.name }),
    ...land.goods.filter((g) => g.made > g.stuck).map((g) => el('span', { className: 'fl-g', role: 'img', ariaLabel: `${titled(word('good', g.good))}: ${g.made - g.stuck}` }, figure('goods', g.good), el('b', { textContent: String(g.made - g.stuck) }))));
