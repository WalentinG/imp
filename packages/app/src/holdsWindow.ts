// Окно «Перевозка»: что едет в столицу в этот ход. По суше везут сами; морем — в трюмах кораблей, что стоят дома.
// Груз каждого товара портов — ряд ящиков, ящик — трюм: полный повезут, пустой ждёт в порту. Касание ящика ставит, сколько везти; «Поровну» отдаёт деление движку.
// Открывают «Хозяйство» (поле «Перевозка»), «Рынок» и лист «Конец хода»; приказ — `holds` через `holdSplit.ts`, проверку делает движок.
import type { Good } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { haulOf } from './haul.ts';
import { checkHold, evenHolds, haulPlan, holdSplitOf, withHold, type HoldRow, type HoldSplit } from './holdSplit.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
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
  /** Почему последнее касание не прошло. */
  let why = '';
  /** Чей товар в причине: значком перед ней, а не словом. */
  let whyGood: Good | null = null;
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const sheet = el('div', { className: 'sheet holds', role: 'dialog', ariaModal: 'true', ariaLabel: 'Перевозка' });
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  const put = (next: Draft): void => ((why = ''), (now = set(next)), show());

  /** Трюмы дома: занятые груз везут, свободные — рынку. */
  function holdBar(split: HoldSplit): HTMLElement {
    const said = `трюмов дома ${split.holds}: под груз ${split.used}, рынку ${split.market}`;
    return el('div', { className: 'holdbar', role: 'img', title: said, ariaLabel: said },
      ...Array.from({ length: split.holds }, (_, i) => el('i', { className: i < split.used ? 'on' : '' })));
  }

  /** Товар портов: ящик — трюм; полные повезут. Ящиков не больше, чем ждёт груза и чем трюмов дома: лишнее видно числом «из n». */
  function row(split: HoldSplit, r: HoldRow): HTMLElement {
    const seen = seenOf(now);
    const name = titled(word('good', r.good));
    const left = r.waiting - r.loaded;
    const can = (n: number): boolean => checkHold(seen, now.draft, now.me, r.good, n).ok;
    const crate = (k: number): HTMLElement => {
      const full = k <= r.loaded;
      const target = full && k === r.loaded ? k - 1 : k;
      const open = target <= r.loaded || can(target);
      const said = full ? `${name}: везти ${target}` : `${name}: везти ${k}`;
      return el('button', {
        type: 'button', className: `crate${full ? ' full' : ''}${open ? '' : ' shut'}`, title: said, ariaLabel: said,
        onclick: () => (open ? put(withHold(seen, now.draft, now.me, r.good, target)) : ((why = reason(r.good, target)), (whyGood = r.good), show())),
      });
    };
    const said = `${name}: ждёт в портах ${r.waiting}, повезут ${r.loaded}${left ? `, пропадёт ${left}` : ''}`;
    return el('div', { className: 'hrow' },
      el('span', { className: 'art', role: 'img', title: said, ariaLabel: said }, figure('goods', r.good)),
      el('span', { className: 'crates' }, ...Array.from({ length: Math.min(r.waiting, split.holds) }, (_, i) => crate(i + 1))),
      el('span', { className: 'count', title: `повезут ${r.loaded} из ${r.waiting}` }, el('b', { textContent: String(r.loaded) }), el('small', { textContent: `из ${r.waiting}` })),
      el('span', { className: 'lost' }, left > 0 && el('b', { className: 'bad', title: `не вывезут — пропадёт ${left}`, textContent: `−${left}` })));
  }

  function reason(good: Good, n: number): string {
    const verdict = checkHold(seenOf(now), now.draft, now.me, good, n);
    return verdict.ok ? '' : titled(verdict.reason);
  }

  function show(): void {
    const seen = seenOf(now);
    const split = holdSplitOf(seen, now.draft, now.me);
    const haul = haulOf(seen, now.me, haulPlan(seen, now.draft, now.me));
    const asks = lotsOf(tradePlanOf(seen, now.draft, now.me));
    const sea = new Map(split.rows.map((r) => [r.good, r.waiting - r.loaded]));
    const land = haul.goods.filter((f) => f.land > 0 || f.lost - (sea.get(f.good) ?? 0) > 0);
    const chip = (good: Good, n: number, lost: number): HTMLElement => {
      const said = `${titled(word('good', good))}: по суше ${n}${lost ? `, не доедет ${lost}` : ''}`;
      return el('span', { className: 'chip', role: 'img', title: said, ariaLabel: said }, figure('goods', good),
        n > 0 && el('b', { textContent: `+${n}` }), lost > 0 && el('b', { className: 'bad', textContent: `−${lost}` }));
    };
    const fleet = split.holds > 0
      ? el('div', { className: 'fleet' }, icon('ship:merchant'),
        el('div', {}, el('p', { textContent: `Дома ${ships(split.ships)}, трюмов ${split.holds}` }), holdBar(split),
          el('small', { textContent: `под груз ${split.used} · рынку ${split.market}` }),
          split.leaving > 0 && el('small', { textContent: `ещё ${ships(split.leaving)} уходит в море — в этот ход не возит` }),
          split.away - split.leaving > 0 && el('small', { textContent: `в море ${ships(split.away - split.leaving)}` })))
      : el('div', { className: 'fleet empty' }, icon('ship:merchant'), el('p', { textContent: holdsCaption(split) }));
    fill(sheet,
      el('h3', { textContent: 'Перевозка' }),
      shut,
      el('h4', {}, icon('town'), el('span', { textContent: 'По суше' }), el('small', { textContent: 'везут сами, без трюмов' })),
      land.length
        ? el('div', { className: 'chips' }, ...land.map((f) => chip(f.good, f.land, Math.max(0, f.lost - (sea.get(f.good) ?? 0)))))
        : el('p', { className: 'calm', textContent: 'По суше в этот ход ничего не едет.' }),
      el('h4', {}, icon('port'), el('span', { textContent: 'Морем' }), el('small', { textContent: split.own ? 'груз делите вы — коснитесь ящика' : 'трюмы делят поровну — коснитесь ящика, чтобы делить самому' })),
      fleet,
      split.rows.length
        ? el('div', { className: 'hlist' }, ...split.rows.map((r) => row(split, r)))
        : el('p', { className: 'calm', textContent: 'В портах груза нет — все трюмы рынку.' }),
      split.cut && el('p', { className: 'cut', textContent: `Трюмов дома стало ${split.holds}, деление урезано с конца списка товаров.` }),
      el('div', { className: `tomarket${asks > split.market ? ' bad' : ''}` }, icon('Рынок'), el('span', { textContent: 'Рынку трюмов: ' }), el('b', { textContent: String(split.market) }),
        split.own && el('button', { type: 'button', className: 'even', textContent: 'Поровну', title: 'вернуть деление движку: поровну между товарами портов', onclick: () => put(evenHolds(seen, now.draft, now.me)) }),
        asks > split.market && el('small', { textContent: `план рынка просит ${asks} — лишнее не купят и не продадут` })),
      el('p', { className: 'why soft', ariaLive: 'polite', ariaLabel: why && whyGood ? `${titled(word('good', whyGood))}: ${why}` : why }, why && whyGood && icon(whyGood), why));
  }

  show();
  queueMicrotask(() => shut.focus());
  return root;
}
