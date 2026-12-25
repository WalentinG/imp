// Окно «Еда»: цветные карточки зерна, мяса и рыбы (склад, привезут, съедят, что едят сперва — Е2), кто ест фигурами (Е1, Щ6, Ш7),
// на сколько хватит, откуда везут по областям, роскошь обученным (Е8), умершие от голода и кнопки к делу.
// Открывает «Еда · Подробно ›» в «Хозяйстве». Числа — `foodBudget.ts`, `foodLands.ts`; решает всё равно движок.
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { WORKER_LEVELS } from '@imp/rules/content';
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import { figure } from './economyParts.ts';
import { industry } from './economyOrders.ts';
import { foodBudget, foodPast } from './foodBudget.ts';
import { firstFood, foodLands, luxuryOf } from './foodLands.ts';
import { eaters, foodCard, hourglass, landChip, luxuryRow } from './foodParts.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import type { Worker } from './supply.ts';
import { powerName } from './words.ts';

export interface FoodGo {
  /** Экран «Перевозка». */
  haul(): void;
  /** На карту — к отряду этого вида. */
  land(worker: Worker): void;
  /** На карту — к клетке. */
  look(x: number, y: number): void;
}

export function foodWindow(party: Party, go: FoodGo): HTMLElement {
  const seen = seenOf(party);
  const me = party.me;
  const budget = foodBudget(seen, party.draft, me);
  const past = foodPast(party.events, me);
  const lands = foodLands(seen, me);
  const luxury = luxuryOf(seen, party.draft, me);
  const close = (): void => root.remove();
  const then = (act: () => void) => (): void => (close(), act());
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });

  const first = firstFood(budget);
  const cards = el('div', { className: 'fcards' }, ...budget.rows.map((r) => foodCard(r, r.good === first)));

  const staff = industry(seen).workers[me]!;
  const ships = (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me);
  const regiments = (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === me);
  const need = budget.mouths.workers + budget.mouths.ships + budget.mouths.regiments;
  const who = el('div', { className: 'fbox fwhos' },
    el('h4', {}, 'Кто ест', el('small', { textContent: 'каждый — 1 еду за ход' })),
    el('div', { className: 'fw-row' },
      eaters('рабочие', WORKER_LEVELS.flatMap((level) => Array.from({ length: staff[level].total }, () => figure('workers', level))), () => figure('workers', 'peasant'), budget.hungry.workers, 'Е1, едят первыми'),
      eaters('корабли', ships.map((s) => figure('ships', s.kind, 'ship:merchant')), () => icon('ship:merchant'), budget.hungry.ships, 'Щ6, после рабочих'),
      eaters('полки', regiments.map((r) => figure('regiments', r.kind, 'arm:lineInfantry')), () => icon('arm:lineInfantry'), budget.hungry.regiments, 'Ш7, последними'),
      el('span', { className: 'fw-sum', title: 'съедят за ход', ariaLabel: `съедят за ход ${need}` }, el('small', { textContent: 'съедят' }), el('b', { textContent: String(need) }))),
    el('p', { className: `fdead${past.died || past.hungryShips || past.hungryRegiments ? ' bad' : ''}` },
      el('span', { className: 'cross', textContent: '†' }), 'умерло от голода в прошлый ход: ', el('b', { textContent: String(past.died) }),
      past.hungryShips > 0 && ` · голодали корабли: ${past.hungryShips}`,
      past.hungryRegiments > 0 && ` · голодали полки: ${past.hungryRegiments}`,
      el('small', { textContent: 'рабочий без еды умирает в тот же ход; корабль и полк — слабеют' })));

  const fromLands = lands.reduce((n, l) => n + l.goods.reduce((m, g) => m + g.made - g.stuck, 0), 0);
  const squeezed = Math.max(0, fromLands - budget.coming);
  const where = el('div', { className: 'fbox fwhere' },
    el('h4', {}, 'Откуда везут', el('small', { textContent: `за ход +${budget.coming}` })),
    lands.length ? el('div', { className: 'flands' }, ...lands.map((l) => landChip(l, (x, y) => (close(), go.look(x, y)))))
      : el('p', { className: 'fnone', textContent: 'Еды не даёт ни одна область: нужна пашня, пастбище или рыба у порта' }),
    squeezed > 0 && el('p', { className: 'fnone bad', textContent: `не влезет в трюмы: ${squeezed}` }),
    el('button', { type: 'button', className: 'fgo', onclick: then(go.haul) }, icon('ship:merchant'), 'Перевозка ›'));

  const trained = luxury.rows.reduce((n, r) => n + r.need, 0);
  const lux = el('div', { className: 'fbox fluxs' },
    el('h4', {}, 'Роскошь обученным', el('small', { textContent: 'каждому 1 за ход' })),
    el('div', { className: 'fx-row' }, ...luxury.rows.map(luxuryRow)),
    el('p', { className: `fnone${luxury.short ? ' bad' : ''}`, textContent: !trained ? 'Обученных нет — пока не нужна. Без роскоши обученный болен и не работает'
      : luxury.short ? `Не хватит ${luxury.short}: заболеют и не дадут труда` : 'Хватит всем: своя или любая другая' }));

  const deeds = el('div', { className: 'fdeeds' },
    el('button', { type: 'button', className: 'fgo', title: 'Строитель поднимет пашню, пастбище или рыбный промысел', onclick: then(() => go.land('builder')) }, figure('units', 'builder'), 'Поднять пашню ›'),
    el('button', { type: 'button', className: 'fgo', title: 'Инженер проведёт дорогу: еда с клеток без пути доедет', onclick: then(() => go.land('engineer')) }, figure('units', 'engineer'), 'Дорога ›'));

  const sheet = el('div', { className: 'sheet sh-win food', role: 'dialog', ariaModal: 'true', ariaLabel: 'Еда' },
    el('div', { className: 'f-head' }, figure('goods', 'grain'), el('h3', { textContent: 'Еда' }), el('small', { textContent: powerName(me) })),
    shut,
    cards,
    el('div', { className: 'fpair' }, who, hourglass(budget)),
    el('div', { className: 'fpair' }, where, lux),
    deeds);
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return root;
}
