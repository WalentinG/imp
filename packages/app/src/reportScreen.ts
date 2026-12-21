// Экран итога хода: открывается сам после «Закончить ход». Разворот книги: слева — ход, год и власть над Старым Светом,
// справа — события хода со знаками, сперва важное; в конце партии слева крупно — чем она кончилась. Строка боя открывает лист боя.
import type { TechId } from '@imp/rules/content';
import { battleSheet } from './battleSheet.ts';
import { battleView } from './battleView.ts';
import { FLAGS } from './countryParts.ts';
import { el, fill } from './dom.ts';
import type { ArtGroup } from './economyArt.ts';
import { figure } from './economyParts.ts';
import type { Ending } from './ending.ts';
import { seenOf } from './draft.ts';
import { icon } from './icons.ts';
import { politics, type Party } from './party.ts';
import { readSign } from './reportSigns.ts';
import { standingView } from './standingView.ts';
import { techPicture } from './techFace.ts';
import { RANKS, report, type Line } from './turnReport.ts';

export interface ReportActions {
  /** Строка ведёт на свою клетку или вкладку; экран итога перед этим закрывается. */
  go(line: Line): void;
  toStart(): void;
}

export interface ReportScreen {
  readonly root: HTMLElement;
  /** Показать итог последнего хода партии. */
  open(party: Party): void;
}

/** Что показать: заголовок, год, чей флаг, конец партии и строки. Без партии — для макета. */
export interface ReportView {
  readonly title: string;
  readonly year: number;
  readonly me: string;
  readonly ending: Ending | null;
  /** Чей флаг у конца: победитель, а при падении и присоединении — свой. */
  readonly endFlag: string;
  readonly lines: readonly Line[];
}

const flagImg = (id: string): HTMLElement | null =>
  (FLAGS as readonly string[]).includes(id) ? el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' }) : null;

/** Знак строки (`readSign`): флаг, рисунок «Стран», наука, фигура или иконка с листа. */
function signOf(sign: string | undefined): HTMLElement | null {
  if (!sign) return null;
  const { kind, name, group } = readSign(sign);
  if (kind === 'flag') return flagImg(name) ?? icon('Страны');
  if (kind === 'deed') return el('img', { className: 'sign', src: `art/countries/${name}.webp`, alt: '' });
  if (kind === 'tech') return techPicture(name as TechId);
  if (kind === 'fig') return figure(group as ArtGroup, name);
  return icon(name);
}

/** Товары строки картинками с числом. */
const goodsOf = (goods: Readonly<Record<string, number>>): HTMLElement =>
  el('span', { className: 'goods' }, ...Object.entries(goods).filter(([, n]) => n > 0).map(([code, n]) => el('span', { className: 'amt' }, figure('goods', code), el('b', { textContent: String(n) }))));

/** «Открыта наука: Печатный станок» — сверху мелко что, ниже крупнее о чём; товары — картинками. Повтор имени раздела не пишется. */
function words(line: Line): HTMLElement {
  const cut = line.text.indexOf(': ');
  if (cut < 0) return el('span', { className: 'say' }, el('b', { textContent: line.text }));
  const [head, rest] = [line.text.slice(0, cut), line.text.slice(cut + 2)];
  return el('span', { className: 'say' }, head !== RANKS[line.rank] && el('small', { textContent: head }), line.goods ? goodsOf(line.goods) : el('b', { textContent: rest[0]!.toUpperCase() + rest.slice(1) }));
}

/** Шапка листа: флаг, ход и год — или конец партии крупно: «Ваша держава пала» и ниже остальное. */
function head({ title, year, me, ending, endFlag }: ReportView): HTMLElement {
  const crest = el('i', { className: 'crest' });
  if (!ending) return el('div', { className: 'title' }, flagImg(me), el('h2', {}, el('span', { textContent: title }), el('small', { textContent: `${year} год` })), crest);
  const cut = ending.text.search(/[!:.]/);
  const said = ending.text.slice(0, cut + (ending.text[cut] === '!' ? 1 : 0));
  const after = ending.text.slice(cut + 1).trim();
  return el('div', { className: `end ${ending.kind}` }, el('span', { className: 'framed' }, flagImg(endFlag)), el('h2', { textContent: said }), after && el('p', { textContent: after[0]!.toUpperCase() + after.slice(1) }), crest);
}

/** Левая и правая страницы и кнопки. `aside` — что ещё на левой (власть над Старым Светом). */
export function reportView(view: ReportView, go: (line: Line) => void, buttons: readonly HTMLElement[], aside: HTMLElement | null = null): HTMLElement[] {
  let shown = 0;
  const row = (line: Line): HTMLElement => {
    const leads = !!(line.cell || line.tab || line.battle);
    const item = el(leads ? 'button' : 'div', { className: `line${line.bad ? ' hurt' : ''}${leads ? ' leads' : ''}`, title: line.text },
      el('span', { className: 'sig' }, signOf(line.sign) ?? el('i', { className: 'dot' })), words(line), leads && el('span', { className: 'to', textContent: '›' }));
    if (leads) item.onclick = () => go(line);
    item.style.setProperty('--i', String(shown++));
    return item;
  };
  const parts = RANKS.flatMap((name, rank) => {
    const own = view.lines.filter((line) => line.rank === rank);
    return own.length ? [el('section', { className: rank ? 'part' : 'part first' }, el('h3', { textContent: name }), ...own.map(row))] : [];
  });
  return [
    el('div', { className: 'left' }, head(view), aside),
    el('div', { className: 'right' }, el('div', { className: 'parts' }, ...(parts.length ? parts : [el('p', { className: 'calm', textContent: 'Ничего заметного не случилось.' })]))),
    el('div', { className: 'leave' }, ...buttons),
  ];
}

export function reportScreen(actions: ReportActions): ReportScreen {
  const root = el('section', { className: 'eco book report', hidden: true });
  const close = (): void => void (root.hidden = true);
  const act = (text: string, go: () => void, main = false): HTMLButtonElement => el('button', { type: 'button', className: main ? 'begin main' : 'begin', textContent: text, onclick: go });

  return {
    root,
    open(party) {
      const { ending, lines } = report(party);
      const { turn, year } = party.game.state;
      const view: ReportView = {
        title: turn > 1 ? `Итог хода ${turn - 1}` : 'Первый ход',
        year,
        me: party.me,
        ending,
        endFlag: ending?.kind === 'lost' || ending?.kind === 'won' ? (politics(party.game).winner ?? party.me) : party.me,
        lines,
      };
      const buttons = ending
        ? [act('Новая партия', actions.toStart, true), act('Посмотреть карту', close)]
        : [act('К началу', actions.toStart), act('Дальше', close, true)];
      const leave = (line: Line): void => (close(), actions.go(line));
      /** Строка боя открывает лист боя поверх итога; с листа — на клетку области. */
      const go = (line: Line): void => {
        if (!line.battle) return leave(line);
        const sheet = battleSheet(battleView(party, line.battle), () => sheet.remove(), line.cell ? () => (sheet.remove(), leave(line)) : null);
        root.append(sheet);
      };
      fill(root, ...reportView(view, go, buttons, standingView(party, seenOf(party))));
      root.hidden = false;
      root.scrollTop = 0;
    },
  };
}
