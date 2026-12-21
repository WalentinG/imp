// Окно «Трюмы»: сколько кораблей дома и сколько у них трюмов, деление трюмов между товарами портов (−/+), что остаётся рынку и что не вывезут.
// Открывают «Рынок» и лист «Конец хода»; приказ — `holds` через `holdSplit.ts`, проверку делает движок.
import type { Good } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { checkHold, evenHolds, holdSplitOf, withHold, type HoldRow, type HoldSplit } from './holdSplit.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { stepper } from './stepper.ts';
import { lotsOf, tradePlanOf } from './tradeOrders.ts';
import { word } from './words.ts';

/** «2 корабля»: число и слово в нужном падеже. */
export function ships(n: number): string {
  const [ten, one] = [n % 100, n % 10];
  const form = ten >= 11 && ten <= 14 ? 'кораблей' : one === 1 ? 'корабль' : one >= 2 && one <= 4 ? 'корабля' : 'кораблей';
  return `${n} ${form}`;
}

/** Подпись у значка трюмов: чем они заняты, или почему их нет. */
export function holdsCaption(split: HoldSplit): string {
  if (split.holds === 0) return split.away ? 'корабли в море — трюмов дома нет' : 'кораблей нет — трюмов нет';
  return `${split.used} из ${split.holds} — заняты перевозкой`;
}

/** Окно поверх экрана; `set` записывает черновик и отдаёт партию после него — окно перерисуется с ней. */
export function holdsWindow(party: Party, set: (next: Draft) => Party): HTMLElement {
  let now = party;
  /** Товар, тронутый последним: если «+» упёрся, внизу сказано во что. */
  let touched: Good | null = null;
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const sheet = el('div', { className: 'sheet holds', role: 'dialog', ariaModal: 'true', ariaLabel: 'Трюмы' });
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  const put = (next: Draft, good: Good | null): void => ((touched = good), (now = set(next)), show());

  function row(split: HoldSplit, r: HoldRow): HTMLElement {
    const seen = seenOf(now);
    const name = titled(word('good', r.good));
    const left = r.waiting - r.loaded;
    const can = (n: number): boolean => checkHold(seen, now.draft, now.me, r.good, n).ok;
    const trimmed = r.asked !== null && r.asked > r.loaded && r.asked > 0 && split.cut;
    const said = `${name}: ждёт в портах ${r.waiting}, повезут ${r.loaded}${left ? `, не вывезут ${left}` : ''}`;
    return el('div', { className: 'hrow', title: said },
      el('span', { className: 'art', role: 'img', ariaLabel: said }, figure('goods', r.good)),
      el('span', { className: 'wait', title: 'ждёт в портах' }, el('small', { textContent: 'в порту' }), el('b', { textContent: String(r.waiting) })),
      stepper(r.loaded, can, (n) => put(withHold(seen, now.draft, now.me, r.good, n), r.good), { name: `трюмы для «${word('good', r.good)}»` }),
      el('span', { className: 'lost' },
        trimmed && el('s', { title: `было роздано ${r.asked}, трюмов стало меньше`, textContent: String(r.asked) }),
        left > 0 && el('b', { className: 'bad', title: `не вывезут: ${left} — пропадёт`, textContent: `−${left}` })));
  }

  function show(): void {
    const seen = seenOf(now);
    const split = holdSplitOf(seen, now.draft, now.me);
    const asks = lotsOf(tradePlanOf(seen, now.draft, now.me));
    const fleet = split.holds > 0
      ? el('p', { className: 'fleet' }, icon('ship:merchant'), el('span', { textContent: `Дома ${ships(split.ships)}, трюмов ${split.holds}` }),
        split.leaving > 0 && el('small', { textContent: `ещё ${ships(split.leaving)} уходит в море — в этот ход не возит` }),
        split.away - split.leaving > 0 && el('small', { textContent: `в море ${ships(split.away - split.leaving)}` }))
      : el('p', { className: 'fleet empty' }, icon('ship:merchant'), el('span', { textContent: holdsCaption(split) }));
    const why = touched ? reason(split, touched) : '';
    fill(sheet,
      el('h3', { textContent: 'Трюмы' }),
      shut,
      fleet,
      split.rows.length
        ? el('div', { className: 'hlist' },
          el('div', { className: 'hhead' }, el('span', { textContent: split.own ? 'Делите вы' : 'Делят поровну' }),
            el('small', { textContent: 'трюмов' }), el('small', { textContent: 'не вывезут' })),
          ...split.rows.map((r) => row(split, r)))
        : el('p', { className: 'calm', textContent: 'В портах груза нет — все трюмы рынку.' }),
      split.cut && el('p', { className: 'cut', textContent: `Трюмов дома стало ${split.holds}, деление урезано с конца списка товаров.` }),
      el('p', { className: `tomarket${asks > split.market ? ' bad' : ''}` }, icon('Рынок'), el('span', { textContent: 'Рынку: ' }), el('b', { textContent: String(split.market) }),
        split.own && el('button', { type: 'button', className: 'even', textContent: 'Поровну', title: 'вернуть деление движку: поровну между товарами портов', onclick: () => put(evenHolds(seen, now.draft, now.me), null) }),
        asks > split.market && el('small', { textContent: `план рынка просит ${asks} — лишнее не купят и не продадут` })),
      el('p', { className: 'why soft', textContent: why }));
  }

  function reason(split: HoldSplit, good: Good): string {
    const r = split.rows.find((x) => x.good === good);
    if (!r) return '';
    const verdict = checkHold(seenOf(now), now.draft, now.me, good, r.loaded + 1);
    return verdict.ok ? '' : `${titled(word('good', good))}: ${verdict.reason}`;
  }

  show();
  queueMicrotask(() => shut.focus());
  return root;
}
