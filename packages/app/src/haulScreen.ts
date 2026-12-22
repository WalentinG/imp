// Экран «Перевозка»: что едет в столицу в этот ход. Лист — все товары двумя колонками, у каждого полоса (`haulStrip.ts`); на полотне — сколько по суше и морем и трюмы;
// свитки — «Нужно в ход» и корабль, таблички — «Пропадёт» и «Авто» (`haulSides.ts`). Строки считает `haulRows.ts`, приказ `holds` — `holdSplit.ts`, решает движок. Вид — haul.css.
import { isRich } from '@imp/rules/content';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { isPc } from './fit.ts';
import { plannedFreight, type Why } from './freight.ts';
import { HAUL_COLUMNS, haulRows, holdUse, moves, type HaulRow } from './haulRows.ts';
import { foodLine, holdBar, legend, lostRows, needRoll, shipRoll } from './haulSides.ts';
import { haulStrip } from './haulStrip.ts';
import { checkHold, evenHolds, haulPlan, holdSplitOf, holdsCaption, withHold } from './holdSplit.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { shell, type ShellExits } from './shell.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

export interface HaulScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

export interface HaulActions {
  draft(next: Draft): void;
  /** Окно «Еда». */
  food(): void;
  /** На карту, к инженеру: груз без дороги. */
  road(): void;
  /** «Наука»: уровень перевозки поднимает она. */
  science(): void;
  /** Верфь: трюмов не хватило. */
  yard(): void;
}

type Way = 'sea' | 'land';

export function haulScreen(actions: HaulActions, exits: ShellExits): HaulScreen {
  const view = shell('haul-screen sh-premium', exits);
  /** Телефон: какие строки на листе. */
  let way: Way = 'sea';

  function show(party: Party): void {
    const { me, draft } = party;
    const seen = seenOf(party);
    const rows = haulRows(seen, draft, me);
    const split = holdSplitOf(seen, draft, me);
    const use = holdUse(seen, draft, me);
    const { lost } = plannedFreight(seen, me, haulPlan(seen, draft, me));
    const all = [...rows.values()];
    const total = (of: (row: HaulRow) => number): number => all.reduce((sum, row) => sum + of(row), 0);
    const [land, sea] = [total((r) => r.land), total((r) => r.loaded)];

    // Одна строка полотна: легенда, а после отказа — почему нельзя.
    const said = el('p', { className: 'hl-say', ariaLive: 'polite' }, ...legend());
    const tell = (text: string, bad = false): void => (fill(said, text), void said.classList.toggle('no', bad));
    if (split.cut) tell(`Трюмов дома стало ${split.holds} — груз урезан`, true);

    const line = (row: HaulRow, only?: Way): HTMLElement => {
      const { good } = row;
      const name = titled(word('good', good));
      const pic = figure('goods', good);
      if (!moves(row)) return pale(row, name, pic);
      const shown = only === 'sea' ? { ...row, land: 0 } : only === 'land' ? { ...row, waiting: 0, loaded: 0 } : row;
      const from = shown.ports.map((p) => `${p.name} ${p.n}`).join(', ');
      const hot = `${name}: ${[shown.land && `по суше ${shown.land}`, shown.waiting && `порты: ${from}`].filter(Boolean).join(' · ')}`;
      const n = el('b', { textContent: String(shown.land + shown.loaded) });
      const face = named(button('', () => tell(hot), 'sh-bare hl-face'), hot);
      face.append(pic, el('span', { textContent: name }));
      const node = el('div', { className: 'hl-row' }, face,
        el('span', { className: `hl-n${shown.loaded < shown.waiting ? ' less' : ''}` }, n, `/${shown.land + shown.waiting}`),
        haulStrip(shown, {
          name, most: Math.min(row.waiting, row.loaded + split.market),
          set: (k) => actions.draft(withHold(seen, draft, me, good, k)),
          refuse: (k) => { const verdict = checkHold(seen, draft, me, good, k); tell(verdict.ok ? '' : `${name}: ${verdict.reason}`, true); },
          preview: (k) => void (n.textContent = String(shown.land + k)),
        }));
      node.dataset.hot = hot;
      node.dataset.good = good;
      return node;
    };

    /** Причина «не хватило трюмов»: свободные есть — раздать поровну, нет — строить корабли. */
    const canEven = split.own && split.market > 0;
    const fix = (why: Why): void => (why === 'road' ? actions.road() : why === 'level' ? actions.science() : canEven ? actions.draft(evenHolds(seen, draft, me)) : actions.yard());
    const losses = (limit: number): HTMLElement[] => lostRows(lost, fix, canEven ? 'раздать трюмы поровну' : 'на верфь', limit);
    const auto = named(button('Авто', () => actions.draft(evenHolds(seen, draft, me)), `sh-gold hl-auto${split.own ? '' : ' on'}`), split.own ? 'Вернуть деление движку: поровну' : 'Трюмы делятся поровну сами');
    auto.ariaPressed = String(!split.own);

    const sums = el('div', { className: 'hl-sums' },
      named(el('span', {}, el('img', { src: 'art/shell/m_haul.svg', alt: '' }), el('b', { textContent: String(land) }), 'по суше'), `По суше едет ${land}, трюмов не нужно`),
      named(el('span', {}, icon('ship:merchant'), el('b', { textContent: String(sea) }), 'морем'), `Морем едет ${sea}, каждому трюм`),
      use.trade > 0 && named(el('span', {}, icon('Рынок'), el('b', { textContent: String(use.trade) }), 'рынку'), use.short ? `Рынку не хватит трюмов: ${use.short}` : `Трюмов под сделки рынка: ${use.trade}`));
    const holds = el('div', { className: 'hl-hold' }, use.all ? holdBar(use) : el('b', { className: 'hl-nohold', textContent: titled(holdsCaption(split)) }), said);

    const common = {
      title: 'Перевозка', hot: `Свободно трюмов: ${use.free} из ${use.all}`, brief: el('span', { className: 'hl-brief' }, icon('ship:merchant'), `${use.free}/${use.all}`),
      top: el('div', { className: 'hl-top' }, sums, holds),
      help: ['По суше груз едет сам, трюмы не нужны.', 'Морем каждая единица занимает трюм корабля, что стоит дома.', 'Коснитесь полосы или стрелок, чтобы поделить трюмы. «Авто» делит поровну.', 'Свободные трюмы достаются рынку.'],
    };
    if (isPc()) {
      view.show(party, {
        ...common, left: needRoll(seen, draft, me, actions.food), right: shipRoll(use, split),
        page: el('div', { className: 'hl-sheet' }, ...HAUL_COLUMNS.map((goods) => el('div', {}, ...goods.map((good) => line(rows.get(good)!))))),
        leftTag: [el('h3', { textContent: 'Пропадёт' }), ...(lost.length ? losses(lost.length > 2 ? 1 : 2) : [el('span', { className: 'hl-calm', textContent: 'ничего — всё доедет' })])],
        rightTag: [el('h3', { textContent: 'Трюмы' }), el('span', { className: 'hl-calm', textContent: split.own ? 'делите вы' : 'поровну, сами' }), auto],
      });
      return;
    }
    const tab = (id: Way, text: string, n: number): HTMLElement => {
      const b = button(`${text} · ${n}`, () => ((way = id), show(party)), way === id ? 'on' : '');
      b.ariaPressed = String(way === id);
      return b;
    };
    const mine = all.filter((row) => (way === 'sea' ? row.waiting : row.land) > 0);
    const none = all.filter((row) => !moves(row));
    view.show(party, {
      ...common,
      page: el('div', { className: 'hl-list' }, foodLine(seen, draft, me, actions.food),
        el('div', { className: 'hl-tabs' }, tab('sea', 'Морем', sea), tab('land', 'По суше', land)),
        ...(mine.length ? mine.map((row) => line(row, way)) : [el('p', { className: 'hl-calm', textContent: way === 'sea' ? 'В портах груза нет — все трюмы рынку.' : 'По суше ничего не едет.' })]),
        way === 'sea' && mine.length > 0 && el('div', { className: 'hl-even' }, el('span', { className: 'hl-calm', textContent: split.own ? 'Трюмы делите вы' : 'Трюмы делятся поровну' }), auto),
        lost.length > 0 && el('div', { className: 'hl-losts' }, el('h3', { textContent: 'Пропадёт' }), ...losses(5)),
        el('div', { className: 'hl-none' }, el('h3', { textContent: 'Пока не возим' }), el('div', {}, ...none.map((row) => {
          const b = button('', () => tell(paleWord(row)), 'sh-bare');
          b.append(figure('goods', row.good));
          return named(b, paleWord(row));
        })))),
    });
  }

  return { root: view.root, show };
}

/** Почему товара нет, коротко. */
const why = (row: HaulRow): string => (row.stuck ? `не доедет ${row.stuck}` : row.opens);
const paleWord = (row: HaulRow): string => {
  const reason = row.stuck ? why(row) : row.opens ? `откроет «${row.opens}»` : 'в этот ход везти нечего';
  return `${titled(word('good', row.good))}: ${reason}`;
};

/** Товар, которого не везут: бледный оттиск строки, в полосе — что его откроет. */
function pale(row: HaulRow, name: string, pic: HTMLElement): HTMLElement {
  const node = named(el('div', { className: `hl-row none${row.stuck ? ' stuck' : ''}` }, el('span', { className: 'hl-face' }, pic, el('span', { textContent: name })), el('span', { className: 'hl-n' }), el('span', { className: 'hl-strip' }, !row.stuck && row.opens !== '' && !isRich(row.good) && icon('Наука'), el('small', { textContent: why(row) }))), paleWord(row));
  node.dataset.good = row.good;
  return node;
}
