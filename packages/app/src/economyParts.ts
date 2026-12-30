// Мелкие части «Хозяйства»: картинка вида, иконка с числом, цена.
import type { Game, PowerId } from '@imp/rules';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { artUrl, type ArtGroup } from './economyArt.ts';
import { leftOf } from './economyLimits.ts';
import { icon } from './icons.ts';
import { techLink } from './techLink.ts';
import { word } from './words.ts';

/** Что нужно разделу: партия глазами игрока, его черновик и куда отдать новый. */
export interface Scene {
  readonly seen: Game;
  readonly me: PowerId;
  readonly draft: Draft;
  set(next: Draft): void;
  /** Показать склад и труд с этим черновиком, не записывая его: пока тянут ползунок. */
  preview(next: Draft): void;
}

/** Картинка вида; её нет — иконка `spare`. Имя говорит тот, в ком она стоит. */
export function figure(group: ArtGroup, name: string, spare = name): HTMLElement {
  const url = artUrl(group, name);
  return url ? el('img', { src: url, alt: '', className: 'fig', decoding: 'sync', draggable: false }) : el('span', { className: 'fig' }, icon(spare));
}

const nameOf = (code: string): string => word('good', word('worker', code));
export const titled = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Иконка с числом; имя — в подсказке и для чтения с экрана. */
export const amount = (code: string, n: number, bad = false): HTMLElement =>
  el('span', { className: bad ? 'amt bad' : 'amt', title: `${nameOf(code)}: ${n}`, role: 'img', ariaLabel: `${nameOf(code)}: ${n}${bad ? ', не хватает' : ''}` }, artUrl('workers', code) ? figure('workers', code) : figure('goods', code), el('b', { textContent: String(n) }));

/** Цена одного; чего не хватает на ещё один, то красное. У закрытого наукой дело не в товаре. */
export const price = ({ seen, me, draft }: Scene, cost: Readonly<Record<string, number>>, open = true): HTMLElement =>
  el('div', { className: 'price' }, ...Object.entries(cost).map(([code, n]) => amount(code, n, open && leftOf(seen, draft, me, code) < n)));

/** Какая наука это откроет; касание ведёт к ней. */
export const science = (tech: string | null): HTMLElement => techLink(tech ?? '', [icon('Наука')!, el('span', { textContent: tech ?? '' })], 'tech');
