// Раздел «Книги» Отряды: строка — фигура, кто и где, чем занят и сколько ходов осталось, «Спать»/«Разбудить», «Распустить» с «Точно?».
import { unitRows, type UnitRow } from './bookRows.ts';
import { empty, onMap, orderSign, sign, toggleButton, type Ledger } from './bookLists.ts';
import { button, el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import { workName } from './names.ts';
import { orderText } from './orderWords.ts';
import { word } from './words.ts';

/** Работа отряда: значок стройки. */
const WORK_SIGN: Readonly<Record<string, string>> = { level: 'improve', road: 'road', rail: 'rail', port: 'port', town: 'town', fort: 'fort', survey: 'prospect' };
const turns = (n: number): string => (n % 10 === 1 && n % 100 !== 11 ? 'ход' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'хода' : 'ходов');

function unitLine(ledger: Ledger, row: UnitRow): HTMLElement {
  const { unit, work, order } = row;
  const name = word('unit', unit.kind);
  const look = button('', () => ledger.look(row.at.x, row.at.y), 'bk-look');
  look.title = look.ariaLabel = `${name}, ${row.place}: показать на карте`;
  look.append(figure('units', unit.kind));
  const doing = work
    ? el('span', { className: 'bk-state busy' }, sign(WORK_SIGN[work.kind] ?? 'work', workName(work.kind)), el('b', { textContent: titled(workName(work.kind)) }), el('span', { textContent: `осталось ${work.turnsLeft} ${turns(work.turnsLeft)}` }))
    : order && order.order !== 'sleep' && order.order !== 'disband'
      ? el('span', { className: 'bk-state busy' }, orderSign(ledger.seen, order), el('span', { textContent: orderText(ledger.seen, order) }))
      : order?.order === 'disband'
        ? el('span', { className: 'bk-state bad', textContent: 'распустят в конце хода' })
        : row.wake || order?.order === 'sleep'
          ? el('span', { className: 'bk-state zz', textContent: 'ᶻ спит' })
          : el('span', { className: 'bk-state', textContent: 'ждёт приказа' });
  const sure = ledger.asking === unit.id && !row.disband.on;
  const { wake } = row;
  const sleep = wake
    ? button('Разбудить', () => (ledger.set(wake), ledger.look(row.at.x, row.at.y)), 'bk-act')
    : toggleButton(ledger, row.sleep, 'ᶻ Спать', 'Спать: не ждать приказа');
  if (wake) sleep.title = sleep.ariaLabel = 'Спит: разбудить и показать на карте';
  const disband = sure
    ? button('Точно?', () => (ledger.ask(null), ledger.set(row.disband.next)), 'bk-act danger')
    : row.disband.on || !row.disband.verdict.ok
      ? toggleButton(ledger, row.disband, 'Распустить', 'Распустить отряд')
      : button('Распустить', () => ledger.ask(unit.id), 'bk-act');
  return el('div', { className: `bk-row unit${order ? ' busy' : ''}${row.disband.on ? ' gone' : ''}` },
    look,
    el('div', { className: 'bk-who' }, el('b', { textContent: titled(name) }), el('small', {}, row.place, ' · ', onMap(ledger, row.at, `${name}, ${row.place}`))),
    doing,
    el('div', { className: 'bk-acts' }, sleep, disband));
}

export function unitsPage(ledger: Ledger): HTMLElement[] {
  const { seen, party } = ledger;
  const rows = unitRows(seen, party.me, party.draft);
  if (!rows.length) return [empty(ledger, 'builder', 'Отрядов нет', 'Отряды')];
  return [el('section', { className: 'bk-group' }, ...rows.map((row) => unitLine(ledger, row)))];
}
