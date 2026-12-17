// Работы отряда плитками: картинка и на скольких клетках. Цена, срок и находки — одной строкой у выбранной плитки, без слов.
import type { Game, Order } from '@imp/rules';
import type { Unit } from '@imp/rules/modules/civilians';
import { brass, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { amount, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { signIcon } from './mapMarks.ts';
import type { Service } from './unitServices.ts';
import { word } from './words.ts';

export interface ServiceActions {
  give(order: Order): void;
  /** Выбрать работу: на карте остаются её клетки; ещё раз — следующая клетка. */
  spot(service: Service): void;
}

/** Картинка работы: иконка листа или `sign:` — значок с карты. */
export function picture(sign: string): HTMLElement | null {
  if (!sign.startsWith('sign:')) return icon(sign);
  const node = el('i', { className: 'ico drawn', ariaHidden: 'true' });
  node.innerHTML = signIcon(sign.slice(5));
  return node;
}

export function hourglass(turns: string): HTMLElement {
  return el('span', { className: 'amt', title: `ходов: ${turns}`, role: 'img', ariaLabel: `ходов: ${turns}` }, el('img', { src: 'art/frame/turn.svg', alt: '' }), el('b', { textContent: turns }));
}

const usable = (s: Service): boolean => !!s.here || s.works.length > 0;

function tile(s: Service, on: boolean, spot: ServiceActions['spot']): HTMLElement {
  const n = s.works.length;
  const name = `${titled(s.label)}${n ? `, клеток: ${n}` : ''}${s.why ? ` — ${s.why}` : ''}`;
  const node = el('button', { type: 'button', className: ['tile', on && 'on', !usable(s) && 'shut'].filter(Boolean).join(' '), title: name, ariaLabel: name, onclick: () => spot(s) }, picture(s.sign), n > 0 && el('b', { textContent: String(n) }));
  node.ariaPressed = String(on);
  return node;
}

/** Строка выбранной работы: имя, цена, срок или что там бывает; у закрытой — почему. Работу на своей клетке запускает кнопка. */
function detail(seen: Game, unit: Unit, draft: Draft, s: Service, give: ServiceActions['give']): HTMLElement {
  const need = Object.entries(s.cost).map(([code, n]) => {
    const left = leftOf(seen, draft, unit.power, code);
    const node = amount(code, n!, left < n!);
    node.title = node.ariaLabel = `${word('good', code)}: нужно ${n}, есть ${left}`;
    return node;
  });
  const finds = s.finds.map((ore) => {
    const node = icon(ore)!;
    node.title = word('good', ore);
    return node;
  });
  const turns = !s.turns ? null : s.turns[0] === s.turns[1] ? String(s.turns[0]) : s.turns.join('–');
  return el('div', { className: 'detail' }, el('b', { textContent: titled(s.label) }),
    ...(usable(s) ? [...need, ...finds, turns && hourglass(turns), s.here && brass('build', 'Построить здесь', () => give(s.here!))] : [el('small', { textContent: s.why ?? '' })]));
}

export function serviceList(seen: Game, unit: Unit, draft: Draft, list: readonly Service[], chosen: string | null, { give, spot }: ServiceActions): HTMLElement | null {
  // Строителю со старта видно только то, что можно: закрытые уровни — когда открытых нет.
  const open = list.filter(usable);
  const shown = unit.kind === 'builder' && open.length ? open : list;
  if (!shown.length) return null;
  const now = shown.find((s) => s.key === chosen);
  return el('div', { className: 'services' }, el('div', { className: 'tiles' }, ...shown.map((s) => tile(s, s === now, spot))), now ? detail(seen, unit, draft, now, give) : null);
}
