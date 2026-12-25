// Окно «Еда» — только сведения: кто ест фигурами (Е1, Щ6, Ш7), общий запас еды и его итог за ход, роскошь обученным (Е8), откуда везут.
// Когда сказать нечего — раздела или строки нет. Числа — `foodBudget.ts`, `foodLands.ts`, части — `foodParts.ts`; решает всё равно движок.
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { WORKER_LEVELS } from '@imp/rules/content';
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import { figure } from './economyParts.ts';
import { industry } from './economyOrders.ts';
import { foodBudget, foodPast } from './foodBudget.ts';
import { foodLands, luxuryOf } from './foodLands.ts';
import { eaters, landChip, luxuryCards, stockRow } from './foodParts.ts';
import type { Party } from './party.ts';

export function foodWindow(party: Party): HTMLElement {
  const seen = seenOf(party);
  const { me, draft } = party;
  const budget = foodBudget(seen, draft, me);
  const past = foodPast(party.events, me);
  const lands = foodLands(seen, me);
  const luxury = luxuryOf(seen, draft, me);
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const part = (title: string, note: string, ...body: (HTMLElement | false)[]): HTMLElement =>
    el('section', {}, el('h4', {}, title, note !== '' && el('small', { textContent: note })), ...body);

  const staff = industry(seen).workers[me]!;
  const ships = (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me);
  const regiments = (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === me);
  const need = budget.mouths.workers + budget.mouths.ships + budget.mouths.regiments;
  const losses = [past.died && `умерло рабочих: ${past.died}`, past.hungryShips && `голодали корабли: ${past.hungryShips}`, past.hungryRegiments && `голодали полки: ${past.hungryRegiments}`].filter(Boolean);
  const who = part('Кто ест', 'каждый — 1 еду за ход',
    el('div', { className: 'fw-row' },
      eaters('рабочие', WORKER_LEVELS.flatMap((level) => Array.from({ length: staff[level].total }, () => level)), (kind) => figure('workers', kind), budget.hungry.workers),
      eaters('корабли', ships.map((s) => s.kind), (kind) => figure('ships', kind, 'ship:merchant'), budget.hungry.ships),
      eaters('полки', regiments.map((r) => r.kind), (kind) => figure('regiments', kind, 'arm:lineInfantry'), budget.hungry.regiments),
      el('span', { className: 'fw-sum' }, el('small', { textContent: budget.lasts === 0 ? 'нужно' : 'съедят' }), el('b', { textContent: String(need) }))),
    losses.length > 0 && el('p', { className: 'fsaid bad', textContent: `В прошлый ход ${losses.join(' · ')}` }));

  // Что доедет, но не влезет в трюмы, и что остаётся на местах без пути.
  const goods = lands.flatMap((l) => l.goods);
  const stuck = goods.reduce((n, g) => n + g.stuck, 0);
  const squeezed = Math.max(0, goods.reduce((n, g) => n + g.made - g.stuck, 0) - budget.coming);
  const missed = [squeezed && `не влезет в трюмы: ${squeezed}`, stuck && `не довезти без дороги: ${stuck}`].filter(Boolean);
  const giving = lands.filter((l) => l.goods.some((g) => g.made > g.stuck));
  const where = giving.length > 0 && part('Откуда везут', 'за ход',
    el('div', { className: 'flands' }, ...giving.map(landChip)),
    missed.length > 0 && el('p', { className: 'fsaid', textContent: `Ещё ${missed.join(' · ')}` }));

  const sheet = el('div', { className: 'sheet sh-win food', role: 'dialog', ariaModal: 'true', ariaLabel: 'Еда' },
    el('h3', { textContent: 'Еда' }), shut,
    who,
    part('Запас', 'едят любую', stockRow(budget)),
    part('Роскошь', luxury.rows.some((r) => r.need) ? 'по одной обученному, любая' : '', luxuryCards(luxury.rows)),
    where);
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return root;
}
