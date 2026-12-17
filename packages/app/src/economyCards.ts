// Из чего собраны карточки «Хозяйства»: картинка, иконка с числом, «что тратится → что получится», «−» число «+» и короткая причина.
import type { Game, PowerId } from '@imp/rules';
import { GOODS, WORKER_LEVELS, type Bundle } from '@imp/rules/content';
import { el } from './dom.ts';
import { check, type Draft } from './draft.ts';
import { artUrl, type ArtGroup } from './economyArt.ts';
import { shortages } from './economyNeeds.ts';
import { countOf, more, orderWith, withCount, type Line } from './economyOrders.ts';
import { icon } from './icons.ts';
import { stepper } from './stepper.ts';
import { word } from './words.ts';

/** Что нужно карточке: партия глазами игрока, его черновик и куда отдать новый. */
export interface Scene {
  readonly seen: Game;
  readonly me: PowerId;
  readonly draft: Draft;
  set(next: Draft): void;
}

/** Картинка фоном: фон спрятанной вкладки браузер не грузит, поэтому всё приходит при первом открытии «Хозяйства». Нет картинки — на её месте иконка `spare`. */
export function picture(group: ArtGroup, name: string, spare = name): HTMLElement {
  const url = artUrl(group, name);
  const node = el('i', { className: 'epic', ariaHidden: 'true' }, !url && icon(spare));
  if (url) node.style.backgroundImage = `url(${url})`;
  return node;
}

const nameOf = (code: string): string => (code === 'labor' ? 'труд' : word('good', word('worker', code)));
const signOf = (code: string): HTMLElement | null => (code === 'labor' ? picture('workers', 'labor') : icon(code));
/** Товар, рабочий или труд по его русскому имени из `shortages`. */
const codeOf = (what: string): string => (what === 'крестьяне' ? 'peasant' : [...GOODS, ...WORKER_LEVELS, 'labor'].find((code) => nameOf(code) === what) ?? what);

/** Иконка с числом; имя товара — во всплывающей подсказке и для чтения с экрана. */
export const amount = (code: string, n: number | string, className = ''): HTMLElement =>
  el('span', { className: `amt ${className}`, title: `${nameOf(code)}: ${n}`, role: 'img', ariaLabel: `${nameOf(code)}: ${n}` }, signOf(code), el('b', { textContent: String(n) }));

export const amounts = (bundle: Bundle | Readonly<Record<string, number>>): HTMLElement[] => Object.entries(bundle).filter(([, n]) => n).map(([code, n]) => amount(code, n));

/** Строка «что тратится → что получится»; `gives` не дан — только цена. */
export const recipe = (cost: Readonly<Record<string, number>>, gives?: string): HTMLElement =>
  el('p', { className: 'flow' }, ...amounts(cost), gives !== undefined && el('span', { className: 'amt' }, '→ ', amount(gives, 1)));

/** Чего не хватит, по коду товара. */
export const lacking = (seen: Game, draft: Draft, me: PowerId): Map<string, { need: number; have: number }> =>
  new Map(shortages(seen, draft, me).map(({ what, need, have }) => [codeOf(what), { need, have }]));

/** Почему «+» закрыт: чего и сколько не хватает на ещё один. Решает `check`; он смотрит приказ отдельно, поэтому и нехватка — одного этого приказа. */
function why({ seen, me, draft }: Scene, at: Line): HTMLElement {
  const verdict = more(seen, draft, me, at);
  if (verdict.ok) return el('p', { className: 'why' });
  const next = orderWith(seen, draft, me, at, countOf(seen, draft, me, at) + 1);
  const alone = at.order === 'produce' ? [next] : [{ power: me, order: 'produce', plan: {} }, next];
  const short = [...lacking(seen, alone, me)].map(([code, { need, have }]) => amount(code, need - have));
  if (at.order === 'train' && verdict.reason.startsWith('столько рабочих')) short.unshift(amount(WORKER_LEVELS[WORKER_LEVELS.indexOf(at.of as never) - 1]!, 1));
  return el('p', { className: 'why', title: verdict.reason }, ...(short.length ? ['нужно ещё', ...short] : [verdict.reason.startsWith('нет свободной') ? 'нет места' : verdict.reason]));
}

/** «−», число, «+» и под ними причина. */
export function counter(scene: Scene, at: Line): HTMLElement[] {
  const { seen, me, draft } = scene;
  return [
    stepper(countOf(seen, draft, me, at), (n) => check(seen, orderWith(seen, draft, me, at, n)).ok, (n) => scene.set(withCount(seen, draft, me, at, n))),
    why(scene, at),
  ];
}

/** Вместо кнопок: какая наука это откроет. */
export const locked = (tech: string | null): HTMLElement => el('p', { className: 'locked' }, icon('Наука'), el('span', {}, 'нужна наука', el('b', { textContent: tech ?? '' })));

/** Карточка: картинка, имя и что под ними. */
export const card = (art: HTMLElement, name: string, ...rest: HTMLElement[]): HTMLElement => el('article', { className: 'ecard' }, art, el('h4', { textContent: name }), ...rest);
