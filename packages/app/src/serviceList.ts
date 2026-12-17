// Список работ отряда: иконка, название, цена и срок. Касание строки — приказ на месте или показ клеток, где это можно.
import type { Game, Order } from '@imp/rules';
import type { Unit } from '@imp/rules/modules/civilians';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { amount, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { signIcon } from './mapMarks.ts';
import type { Service } from './unitServices.ts';

export interface ServiceActions {
  give(order: Order): void;
  /** Показать на карте клетки этой работы; ещё раз — следующую клетку. */
  spot(service: Service): void;
}

function picture(sign: string): HTMLElement | null {
  if (!sign.startsWith('sign:')) return icon(sign);
  const node = el('i', { className: 'ico drawn', ariaHidden: 'true' });
  node.innerHTML = signIcon(sign.slice(5));
  return node;
}

const turnsText = ([least, most]: readonly [number, number]): string => (least === most ? String(least) : `${least}–${most}`);

function line(seen: Game, unit: Unit, draft: Draft, s: Service, on: boolean, { give, spot }: ServiceActions): HTMLElement {
  const usable = !!s.here || s.works.length > 0;
  const need = Object.entries(s.cost).map(([code, n]) => amount(code, n!, leftOf(seen, draft, unit.power, code) < n!));
  const time = s.turns && el('span', { className: 'amt', title: `ходов: ${turnsText(s.turns)}`, role: 'img', ariaLabel: `ходов: ${turnsText(s.turns)}` }, el('img', { src: 'art/frame/turn.svg', alt: '' }), el('b', { textContent: turnsText(s.turns) }));
  const finds = s.finds.map((ore) => amount(ore, 0)).map((node) => (node.lastChild!.remove(), (node.title = node.ariaLabel = node.title.split(':')[0]!), node));
  const name = el('span', { className: 'what' }, el('b', { textContent: titled(s.label) }), s.works.length > 0 && el('small', { textContent: `клеток: ${s.works.length}` }), !usable && s.why !== null && el('small', { textContent: s.why }));
  const node = el('button', { type: 'button', className: ['service', on && 'on', !usable && 'shut'].filter(Boolean).join(' '), disabled: !usable, onclick: () => (s.here ? give(s.here) : spot(s)) }, picture(s.sign), name, el('span', { className: 'needs' }, ...need, ...finds, time));
  node.title = s.here ? 'Построить здесь' : usable ? 'Показать, где' : s.why ?? '';
  return node;
}

export function serviceList(seen: Game, unit: Unit, draft: Draft, list: readonly Service[], chosen: string | null, actions: ServiceActions): HTMLElement | null {
  if (!list.length) return null;
  // Склад — только то, что нужно этим работам.
  const goods = [...new Set(list.flatMap((s) => Object.keys(s.cost)))];
  const stock = goods.length > 0 && el('div', { className: 'have' }, el('span', { textContent: 'Есть' }), ...goods.map((code) => amount(code, leftOf(seen, draft, unit.power, code))));
  return el('div', { className: 'services' }, stock, ...list.map((s) => line(seen, unit, draft, s, s.key === chosen, actions)));
}
