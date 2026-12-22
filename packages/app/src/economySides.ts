// Свитки «Хозяйства», общие для всех пяти разделов: слева рабочие по уровням, больные и умершие от голода, справа еда и перевозка — кнопки: окно «Еда» и экран «Перевозка». На телефоне те же узлы стоят строками под содержимым. Числа — из партии. Вид — economy.css.
import type { GameEvent } from '@imp/rules';
import { FOODS, WORKERS, WORKER_LEVELS, type WorkerLevel } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import { shelfOf } from './economyNeeds.ts';
import { leftOf } from './economyLimits.ts';
import { industry } from './economyOrders.ts';
import { figure, titled, type Scene } from './economyParts.ts';
import { foodBudget, foodPast } from './foodBudget.ts';
import { luxuryOf } from './foodLands.ts';
import { turns } from './foodParts.ts';
import { haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { icon } from './icons.ts';
import { named } from './shellParts.ts';
import { arrived } from './supply.ts';
import { word } from './words.ts';

/** Рабочие: фигура и число, касание ведёт в «Рабочие»; `man` — кого там смотрят. Больных и умерших видно, только если они есть. */
export function crewSide({ seen, me, draft }: Scene, events: readonly GameEvent[], man: string | undefined, open: (level: WorkerLevel) => void): HTMLElement {
  const workers = industry(seen).workers[me]!;
  const sick = WORKER_LEVELS.reduce((n, level) => n + workers[level].sick, 0);
  const { died } = foodPast(events, me);
  return el('div', { className: 'ec-crew' },
    ...WORKER_LEVELS.map((level) => {
      const total = Math.max(0, leftOf(seen, draft, me, level));
      return named(el('button', { type: 'button', className: ['ec-man', !total && 'zero', level === man && 'on'].filter(Boolean).join(' '), onclick: () => open(level) }, figure('workers', level), el('b', { textContent: String(total) })),
        `${titled(word('worker', level))}: ${total}, труд каждого ${WORKERS[level].labor}`);
    }),
    (sick > 0 || died > 0) && el('div', { className: 'ec-woe' },
      sick > 0 && named(el('span', { role: 'img' }, figure('workers', 'sick'), el('b', { textContent: String(sick) })), `Больны и не работают: ${sick}`),
      died > 0 && named(el('span', { role: 'img' }, el('i', { className: 'cross', textContent: '†' }), el('b', { textContent: String(died) })), `Умерло от голода в прошлый ход: ${died}`)));
}

/** Еда на складе, запас за ход, нехватка роскоши; ниже трюмы и что пропадёт в портах и на клетках. */
export function storesSide({ seen, me, draft }: Scene, events: readonly GameEvent[], open: { food(): void; haul(): void }): HTMLElement {
  const [came, shelf] = [arrived(events, me), shelfOf(seen, me)];
  const { net, lasts } = foodBudget(seen, draft, me);
  const { rows, short } = luxuryOf(seen, draft, me);
  const trend = net > 0 ? `+${net}` : net < 0 ? `−${-net}` : '0';
  const worry = net < 0 && lasts !== null ? (lasts > 0 ? `хватит на ${turns(lasts)}` : 'уже не хватает') : 'за ход';
  const food = named(el('button', { type: 'button', className: 'ec-food', onclick: open.food }), `Еда: ${trend} за ход${net < 0 && lasts !== null ? `, ${worry}` : ''}`);
  fill(food,
    ...FOODS.map((good) => {
      const node = el('span', { className: shelf[good] ? 'ec-eat' : 'ec-eat zero' }, figure('goods', good), el('b', { textContent: String(shelf[good]) }));
      node.dataset.hot = `${titled(word('good', good))}: ${shelf[good]}, привезли за ход ${came[good] ?? 0}`;
      return node;
    }),
    el('span', { className: net < 0 ? 'ec-net bad' : 'ec-net' }, el('b', { textContent: trend }), el('small', { textContent: worry })));
  food.dataset.good = 'food'; // сюда ведёт крестьянин из карточки клетки
  const poor = rows.filter((r) => r.need > r.have);
  if (short > 0) {
    const lack = el('span', { className: 'ec-lux bad' }, ...poor.map((r) => el('span', {}, figure('goods', r.good), el('b', { textContent: `${r.have}/${r.need}` }))));
    lack.dataset.hot = `Не хватит роскоши: ${poor.map((r) => `${word('good', r.good)} ${r.have} из ${r.need}`).join(', ')} — ${short} заболеют`;
    food.append(lack);
  }
  const haul = haulOf(seen, me, haulPlan(seen, draft, me));
  const carry = named(el('button', { type: 'button', className: 'ec-haul', onclick: open.haul }, icon('ship:merchant'), el('b', { textContent: `${haul.used}/${haul.holds}` }),
    el('small', haul.lost ? { className: 'bad', textContent: `пропадёт ${haul.lost}` } : { textContent: 'трюмы' })),
  `Перевозка: занято трюмов ${haul.used} из ${haul.holds}${haul.lost ? `, пропадёт ${haul.lost}` : ''}`);
  return el('div', { className: 'ec-stores' }, food, carry);
}
