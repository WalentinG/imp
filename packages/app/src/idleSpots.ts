// Что простаивает перед концом хода: место в науке, рабочие, верфь, трюмы — и вызов союзника без ответа. Только то, что можно исправить сейчас:
// в науке есть что изучать, на корабль хватает всего, трюмы дома свободны. Отряды — `waitList.ts`, предложения держав — `offers.ts`. DOM нет.
import type { TechId } from '@imp/rules/content';
import { available } from '@imp/rules/modules/stock';
import { placesOf } from '@imp/rules/modules/technology';
import { diplomacy, ordered } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import { GROUPS } from './economyKinds.ts';
import { fits } from './economyLimits.ts';
import { shelfOf, spending } from './economyNeeds.ts';
import { countOf } from './economyOrders.ts';
import { holdSplitOf } from './holdSplit.ts';
import type { Party } from './party.ts';
import { openTechs, researchPlanOf, science, stepOf } from './researchOrders.ts';
import { lotsOf, tradePlanOf } from './tradeOrders.ts';
import type { Ahead } from './turnAhead.ts';
import { powerName, word } from './words.ts';

export interface IdleSpot {
  readonly id: 'call' | 'science' | 'workers' | 'yard' | 'holds' | 'cargo';
  readonly sign: string;
  readonly title: string;
  readonly note: string;
  /** Сколько простаивает. */
  readonly count?: number;
  /** Куда ведёт касание: вкладка игры, «верфь» в «Найме» или деление трюмов на «Перевозке». */
  readonly to: 'Хозяйство' | 'Рынок' | 'Наука' | 'Страны' | 'yard' | 'holds';
}

/** `party` — с черновиком, каким он уйдёт в ход (при «Авто» — с планом бота); `ahead` — строки `aheadOf`: из них — простой мастерских. */
export function idleSpots(party: Party, ahead: readonly Ahead[]): IdleSpot[] {
  const { me, draft } = party;
  const seen = seenOf(party);
  const spots: IdleSpot[] = [];

  const state = diplomacy(seen);
  for (const { ally, victim, attacker } of state.calls)
    if (ally === me && !ordered(draft, me, 'war', attacker))
      spots.push({ id: 'call', sign: `flag:${victim}`, title: `${powerName(victim)} зовёт на войну`, note: `враг — ${powerName(attacker)}; промолчите — союз кончится`, to: 'Страны' });

  const plan = Object.entries(researchPlanOf(seen, draft, me)) as [TechId, number][];
  const free = placesOf(science(seen, me).known) - plan.length;
  const money = available(shelfOf(seen, me), 'money') - (spending(seen, draft, me).money ?? 0);
  // Проект без вклада ждёт чужих знаний (У9); денег хватило бы на шаг — он простаивает.
  const poor = plan.filter(([id, pay]) => !pay && money >= stepOf(id)).length;
  if (free > 0 && openTechs(seen, draft, me).length) spots.push({ id: 'science', sign: 'Наука', title: 'Наука', note: 'мест свободно', count: free, to: 'Наука' });
  else if (poor) spots.push({ id: 'science', sign: 'Наука', title: 'Наука', note: 'изучают без денег', count: poor, to: 'Наука' });

  const shop = ahead.find((a) => a.idle);
  if (shop) spots.push({ id: 'workers', sign: 'fig:workers/peasant', title: 'Рабочие', note: shop.note, count: shop.free ?? 0, to: 'Хозяйство' });

  const lines = GROUPS['Флот'].kinds(seen, me).filter((k) => !k.tech).map((k) => ({ order: 'build', of: k.of }) as const);
  const ship = lines.some((line) => countOf(seen, draft, me, line) > 0) ? undefined : lines.filter((line) => fits(seen, draft, me, line, 1)).at(-1);
  if (ship) spots.push({ id: 'yard', sign: `fig:ships/${ship.of}`, title: 'Верфь', note: `хватает на корабль: ${word('ship', ship.of)}`, to: 'yard' });

  const split = holdSplitOf(seen, draft, me);
  const left = split.rows.reduce((sum, r) => sum + r.waiting - r.loaded, 0);
  // Груз ждёт, а трюмы пусты — делить надо трюмы; груза больше нет — пустые занимает рынок (Ф2: сделка — трюм).
  const empty = split.market - lotsOf(tradePlanOf(seen, draft, me));
  if (left > 0) spots.push({ id: 'cargo', sign: 'ship:merchant', title: 'Груз в портах', note: empty > 0 ? 'не вывезут, а трюмы есть' : 'не вывезут: мало трюмов', count: left, to: 'holds' });
  else if (empty > 0) spots.push({ id: 'holds', sign: 'ship:merchant', title: 'Трюмы', note: `пусты из ${split.holds} — можно торговать`, count: empty, to: 'Рынок' });
  return spots;
}
