// Окно «Еда» — нарисованная кладовая, только сведения: табличка с главным, полка еды (один запас, Е2), полка роскоши (Е8), внизу кто ест (Е1, Щ6, Ш7) и что привезут.
// Запас — числом, а не горкой: на складе бывают сотни. Нечего сказать — строки нет. Числа — `foodBudget.ts`, `foodLands.ts`, части — `foodParts.ts`; решает всё равно движок.
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { WORKER_LEVELS } from '@imp/rules/content';
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import { industry } from './economyOrders.ts';
import { foodBudget, foodPast } from './foodBudget.ts';
import { foodLands, luxuryOf } from './foodLands.ts';
import { cargo, crowd, foodShelf, luxuryShelf, plaque } from './foodParts.ts';
import type { Party } from './party.ts';

export function foodWindow(party: Party): HTMLElement {
  const seen = seenOf(party);
  const { me, draft } = party;
  const budget = foodBudget(seen, draft, me);
  const past = foodPast(party.events, me);
  const luxury = luxuryOf(seen, draft, me);
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });

  const staff = industry(seen).workers[me]!;
  const ships = (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me);
  const regiments = (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === me);
  const need = budget.mouths.workers + budget.mouths.ships + budget.mouths.regiments;

  // Что доедет, но не влезет в трюмы, и что остаётся на местах без пути.
  const goods = foodLands(seen, me).flatMap((l) => l.goods);
  const stuck = goods.reduce((n, g) => n + g.stuck, 0);
  const squeezed = Math.max(0, goods.reduce((n, g) => n + g.made - g.stuck, 0) - budget.coming);
  const said = [
    past.died && `В прошлый ход от голода умерло рабочих: ${past.died}`,
    past.hungryShips + past.hungryRegiments && `В прошлый ход голодали корабли и полки: ${past.hungryShips + past.hungryRegiments}`,
    squeezed && `Не влезет в трюмы: ${squeezed}`,
    stuck && `Не довезти без дороги: ${stuck}`,
  ].filter((text): text is string => !!text);

  const sheet = el('div', { className: 'sheet sh-win food', role: 'dialog', ariaModal: 'true', ariaLabel: 'Еда' },
    plaque(budget), shut,
    foodShelf(budget),
    // Ни обученных, ни роскоши — полки нет.
    luxury.rows.some((l) => l.need || l.stock || l.gain) && luxuryShelf(luxury.rows),
    el('div', { className: 'f-floor' },
      crowd(need, [
        ...WORKER_LEVELS.map((level) => ({ group: 'workers' as const, kind: level, n: staff[level].total })),
        ...tally(ships).map(([kind, n]) => ({ group: 'ships' as const, kind, n })),
        ...tally(regiments).map(([kind, n]) => ({ group: 'regiments' as const, kind, n })),
      ].filter(({ n }) => n > 0)),
      cargo(budget)),
    said.length > 0 && el('p', { className: 'f-said', textContent: said.join(' · ') }));
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return root;
}

/** Сколько каждого вида, в порядке встречи. */
function tally(all: readonly { kind: string }[]): [string, number][] {
  const count = new Map<string, number>();
  for (const { kind } of all) count.set(kind, (count.get(kind) ?? 0) + 1);
  return [...count];
}
