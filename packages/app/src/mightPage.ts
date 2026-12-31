// «Страны», раздел «Сила»: показатели держав столбцами в их красках или линиями по годам, как Game Status оригинала. Счёт — might.ts, линии — mightChart.ts, вид — might.css.
import { el } from './dom.ts';
import { isPc } from './fit.ts';
import { icon } from './icons.ts';
import { MEASURES, mightOf, ranked, type Measure, type PowerMight } from './might.ts';
import { SIGNS, chart } from './mightChart.ts';
import { linesOf } from './mightHistory.ts';
import { PARTS, type Part } from './mightTotal.ts';
import type { Party } from './party.ts';
import type { ShellParts } from './shell.ts';
import { play } from './soundPlayer.ts';
import { powerName } from './words.ts';

interface Face {
  /** Имя иконки; `null` — корона: на листе иконок её нет. */
  readonly sign: string | null;
  readonly name: string;
  /** Что за число: строка под именем. */
  readonly note: string;
  /** То же по годам, если число другое: за ход — среднее. */
  readonly mean?: string;
  /** Вместо столбцов, пока у всех ноль. */
  readonly none: string;
  /** Знак и слово второго числа; нет — его не показываем. */
  readonly more?: readonly [sign: string, word: string];
}
const FACES: Readonly<Record<Measure, Face>> = {
  total: { sign: null, name: 'Общая сила', note: 'войско, земля, флот, труд и наука', none: 'Сил ни у кого нет' },
  army: { sign: 'arm:heavyInfantry', name: 'Военная сила', note: 'сила всех полков', none: 'Полков ни у кого нет', more: ['arm:heavyInfantry', 'полков'] },
  navy: { sign: 'ship:battle', name: 'Боевой флот', note: 'боевые корабли', none: 'Боевых кораблей ещё ни у кого нет' },
  merchant: { sign: 'ship:merchant', name: 'Торговый флот', note: 'трюмы всех кораблей', none: 'Кораблей ни у кого нет', more: ['ship:merchant', 'купцов'] },
  land: { sign: 'capital', name: 'Земля', note: 'области дома и за морем', none: 'Земли ни у кого нет', more: ['ship:fast', 'за морем'] },
  labour: { sign: 'builder', name: 'Труд', note: 'рабочие', none: 'Рабочих ни у кого нет' },
  industry: { sign: 'Хозяйство', name: 'Промышленность', note: 'товары заводов за прошлый ход', mean: 'товары за ход, среднее по пяти', none: 'За прошлый ход заводы ничего не сделали' },
  science: { sign: 'Наука', name: 'Наука', note: 'открытые науки', none: 'Наук ещё никто не открыл' },
  exports: { sign: 'Рынок', name: 'Вывоз', note: 'выручка на рынке за прошлый ход', mean: 'выручка за ход, среднее по пяти', none: 'За прошлый ход никто ничего не продал' },
  overseas: { sign: 'gold', name: 'Доход из‑за моря', note: 'колонии и богатства за прошлый ход', mean: 'доход за ход, среднее по пяти', none: 'За прошлый ход из‑за моря ничего не пришло' },
};
/** Порядок знаков: общая сила — первой. */
const SHOWN: readonly Measure[] = ['total', ...MEASURES.filter((m) => m !== 'total')];
const PART_NAMES: Readonly<Record<Part, string>> = { army: 'войско', land: 'земля', navy: 'флот', labour: 'труд', science: 'наука' };
const HELP = ['Кто из держав сильнее и чем.', 'Под знаком — ваше место среди держав; коснитесь знака, чтобы сравнить.', 'Рисунок в углу листа — те же державы по годам.'];
const NTH = ['первые', 'вторые', 'третьи', 'четвёртые', 'пятые', 'шестые'];
const OF = ['одной', 'двух', 'трёх', 'четырёх', 'пяти', 'шести'];

const empty = (table: readonly PowerMight[], measure: Measure): boolean => table.every((p) => !p.marks[measure].n);
/** Своё место коротко: «3‑е»; сравнивать нечего — черта. */
const placeText = (table: readonly PowerMight[], measure: Measure): string => {
  const mine = table.find((p) => p.me);
  return mine && !empty(table, measure) ? `${mine.marks[measure].place}‑е` : '—';
};
/** То же словами — на ленту. */
export function placeWords(table: readonly PowerMight[], measure: Measure): string {
  const mine = table.find((p) => p.me);
  if (!mine || empty(table, measure)) return 'Все наравне';
  return `Вы ${NTH[mine.marks[measure].place - 1]} из ${OF[table.length - 1]}`;
}

type Color = (id: string) => string;
const flag = (id: string): HTMLElement => el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' });

const signOf = (measure: Measure): HTMLElement | null => (FACES[measure].sign ? icon(FACES[measure].sign) : el('img', { className: 'ico mt-crown', src: 'art/shell/crown.svg', alt: '' }));

/** Слой общей силы: та же краска, гуще или бледнее (`mt-army`…`mt-science`). */
function layer(p: PowerMight, part: Part): HTMLElement {
  const n = Math.round(p.parts[part]);
  const node = el('span', { className: `mt-${part}`, title: `${powerName(p.id)}, ${PART_NAMES[part]}: ${n}` });
  node.style.flexGrow = String(p.parts[part]);
  return node;
}
/** Какой слой что значит: строка под именем вместо подписи. */
const legend = (): HTMLElement => el('p', { className: 'mt-note mt-legend' }, ...PARTS.map((part) => el('span', {}, el('i', { className: `mt-${part}` }), signOf(part), PART_NAMES[part])));

/** Столбец (ПК) или полоса (телефон) державы: длина — доля от сильнейшей. */
function powerRow(p: PowerMight, measure: Measure, top: number, color: Color, withMore: boolean): HTMLElement {
  const { n, more } = p.marks[measure];
  const { more: second } = FACES[measure];
  const bar = el('i', { hidden: !n });
  bar.style.backgroundColor = color(p.id);
  if (measure === 'total') bar.append(...PARTS.map((part) => layer(p, part)));
  const line = el('span', { className: 'mt-bar' }, bar);
  line.style.setProperty('--part', String(n / (top || 1)));
  return el('li', { className: p.me ? 'me' : '' },
    el('b', { textContent: top ? String(n) : '' }), line, flag(p.id), el('span', { className: 'mt-name', textContent: powerName(p.id) }),
    !!(withMore && second) && more !== undefined && el('span', { className: 'mt-more', title: `${powerName(p.id)}: ${second[1]} ${more}` }, icon(second[0]), String(more)));
}

function columns(table: readonly PowerMight[], measure: Measure, color: Color): HTMLElement {
  const rows = ranked(table, measure);
  const top = rows[0]?.marks[measure].n ?? 0;
  // Второе число, когда оно у всех ноль, — лишний ряд нулей.
  const withMore = rows.some((p) => p.marks[measure].more);
  return el('div', { className: `mt-rows${top ? '' : ' none'}` }, el('ul', {}, ...rows.map((p) => powerRow(p, measure, top, color, withMore))), !top && el('p', { textContent: FACES[measure].none }));
}

/** С такого числа ходов есть что рисовать по годам. */
const ENOUGH = 3;
/** Показателя никогда ни у кого не было — `null`: рисовать нечего. */
function byYears({ game, me, history }: Party, measure: Measure, color: Color): HTMLElement | null {
  const lines = linesOf(history, game.state.settings.powers, me, measure);
  if (lines.every((l) => l.spots.every(([, n]) => !n))) return null;
  return el('div', { className: 'mt-rows', innerHTML: chart(lines, { pc: isPc(), color, name: powerName }) });
}

export interface MightPage {
  parts(party: Party, color: Color): Omit<ShellParts, 'title' | 'sections'>;
}

/** Помнит выбранный показатель; `again` — перерисовать экран. */
export function mightPage(again: () => void): MightPage {
  let measure: Measure = 'total';
  /** Лист по годам, а не на сейчас. */
  let years = false;
  const turn = (): HTMLElement => {
    const label = years ? 'Сейчас' : 'По годам';
    return el('button', { type: 'button', className: 'mt-turn', ariaLabel: label, title: label, onclick: () => ((years = !years), play('page'), again()) }, el('span', { innerHTML: years ? SIGNS.now : SIGNS.years }), el('small', { textContent: label }));
  };
  const pick = (table: readonly PowerMight[], m: Measure): HTMLElement => {
    const { name } = FACES[m];
    const place = placeText(table, m);
    const on = m === measure;
    return el('button', { type: 'button', className: `mt-pick${on ? ' on' : ''}${place === '1‑е' ? ' top' : ''}`, title: name, ariaLabel: `${name}, место ${place}`, ariaPressed: String(on), onclick: () => ((measure = m), again()) },
      signOf(m), el('b', { textContent: place }), el('small', { textContent: on ? name : '' }));
  };
  return {
    parts(party, color) {
      const table = mightOf(party);
      const { name, note, mean } = FACES[measure];
      const enough = party.history.length >= ENOUGH;
      const old = years && enough ? byYears(party, measure, color) : null;
      const pc = isPc();
      const picks = SHOWN.map((m) => pick(table, m));
      const roll = (from: number, to?: number): HTMLElement => el('div', { className: 'mt-roll' }, ...picks.slice(from, to));
      return {
        hot: placeWords(table, measure),
        brief: el('b', { textContent: placeText(table, measure), title: placeWords(table, measure) }),
        help: HELP,
        ...(pc && { left: [roll(0, 5)], right: [roll(5)] }),
        page: el('div', { className: 'mt-sheet' }, !pc && el('div', { className: 'mt-signs' }, ...picks),
          el('h2', { textContent: name }), measure === 'total' && !old ? legend() : el('p', { className: 'mt-note', textContent: (old && mean) || note }), old ?? columns(table, measure, color), enough && turn()),
      };
    },
  };
}
