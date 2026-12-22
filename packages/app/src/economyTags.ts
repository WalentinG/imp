// Нижние таблички «Хозяйства», только ПК: слева «Приказ хода» — кого наняли в этот ход и свободный труд, справа «Выйдет» — что сделают мастерские. Вид — economy.css.
import type { Order } from '@imp/rules';
import { GOODS, RECIPES, SHIPS, REGIMENTS, WORKER_LEVELS, type RecipeId, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import type { ArtGroup } from './economyArt.ts';
import { labor } from './economyNeeds.ts';
import { lessonsOf, planOf } from './economyOrders.ts';
import { figure, titled, type Scene } from './economyParts.ts';
import type { HireSection } from './hirePage.ts';
import { icon } from './icons.ts';
import type { Part } from './shell.ts';
import { named } from './shellParts.ts';
import { word, type WordGroup } from './words.ts';

/** Кого наняли в этот ход и в каком разделе это видно. */
export interface Hired {
  readonly section: HireSection;
  readonly art: ArtGroup;
  readonly words: WordGroup;
  readonly of: string;
  readonly n: number;
}

/** Найм черновика по разделам: полки, корабли, рабочие, отряды. */
export function hiredOf(draft: Draft, me: string): Hired[] {
  const own = (order: string): Order[] => draft.filter((o) => o.power === me && o.order === order);
  const units = new Map<string, number>();
  for (const { kind } of own('hire')) units.set(kind as string, (units.get(kind as string) ?? 0) + 1);
  const lessons = lessonsOf(draft, me);
  const peasants = own('recruit').reduce((n, o) => n + (o.count as number), 0);
  return [
    ...own('enlist').map((o): Hired => ({ section: 'Армия', art: 'regiments', words: 'regiment', of: o.kind as string, n: o.count as number })),
    ...own('build').map((o): Hired => ({ section: 'Флот', art: 'ships', words: 'ship', of: o.kind as string, n: o.count as number })),
    ...WORKER_LEVELS.map((of, i): Hired => ({ section: 'Рабочие', art: 'workers', words: 'worker', of, n: i ? lessons[of] ?? 0 : peasants })),
    ...[...units].map(([of, n]): Hired => ({ section: 'Отряды', art: 'units', words: 'unit', of, n })),
  ].filter(({ n }) => n > 0);
}

const spareOf = ({ art, of }: Hired): string => (art === 'regiments' ? `arm:${REGIMENTS[of as RegimentKind].arm}` : art === 'ships' ? `ship:${SHIPS[of as ShipKind].class}` : of);

/** Свободный труд: сколько осталось и сколько всего; меньше нуля — план просит лишнее. */
export const freeLabor = ({ seen, me }: Scene, draft: Draft): { free: number; have: number } => {
  const { have, asked } = labor(seen, draft, me);
  return { free: have - asked, have };
};

/** Сколько лиц помещается на табличке. */
const FACES = 2;
export function orderTag(scene: Scene, draft: Draft, open: (section: HireSection, of: string) => void): Part[] {
  const all = hiredOf(draft, scene.me);
  const { free, have } = freeLabor(scene, draft);
  const shown = all.slice(0, FACES);
  const rest = all.slice(shown.length).reduce((n, h) => n + h.n, 0);
  return [
    el('h3', { textContent: 'Приказ хода' }),
    ...shown.map((h) => named(el('button', { type: 'button', className: 'ec-face', onclick: () => open(h.section, h.of) }, figure(h.art, h.of, spareOf(h)), el('b', { textContent: String(h.n) })), `${titled(word(h.words, h.of))}: +${h.n}`)),
    rest > 0 && named(el('b', { className: 'ec-rest', textContent: `+${rest}` }), `Ещё нанято: ${rest}`),
    !all.length && el('span', { className: 'ec-none', textContent: 'никого не наняли' }),
    named(el('span', { className: free < 0 ? 'ec-labor bad' : 'ec-labor', role: 'img' }, icon('work'), el('span', {}, el('b', { textContent: String(free).replace('-', '−') }), ` из ${have}`, el('br'), 'труда')), `Свободный труд: ${free} из ${have}`),
  ];
}

/** Что выйдет из мастерских к новому ходу: ткань из шерсти и хлопка — одним числом. */
export function outputOf(scene: Scene, draft: Draft): { good: string; n: number }[] {
  const sum = new Map<string, number>();
  for (const [id, n] of Object.entries(planOf(scene.seen, draft, scene.me)) as [RecipeId, number][]) if (n) sum.set(RECIPES[id].output, (sum.get(RECIPES[id].output) ?? 0) + n);
  return GOODS.filter((good) => sum.has(good)).map((good) => ({ good, n: sum.get(good)! }));
}

export function madeTag(scene: Scene, draft: Draft): Part[] {
  const all = outputOf(scene, draft);
  return [
    el('h3', { textContent: 'Выйдет' }),
    all.length
      ? el('div', { className: all.length > 4 ? 'ec-outs many' : 'ec-outs' }, ...all.map(({ good, n }) => named(el('span', { role: 'img' }, figure('goods', good), el('b', { textContent: `+${n}` })), `${titled(word('good', good))}: +${n} к новому ходу`)))
      : el('span', { className: 'ec-none', textContent: 'мастерские стоят' }),
  ];
}
