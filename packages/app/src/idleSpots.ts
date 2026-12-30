// Советы листа «Перед концом хода»: сперва потери (голод, столица без полков, долг), потом простой (наука, рабочие, верфь, трюмы). Условия согласованы
// с автором 24.12.2026 — docs/turn-end.md. Простой — только то, что можно исправить сейчас и не в долг; торговать или нет, решает игрок: о рынке советов нет.
// Отряды — `waitList.ts`. DOM нет.
import { SHIPS, type ShipKind } from '@imp/rules/content';
import { alliedWith, atWar } from '@imp/rules/modules/diplomacy';
import { ARMY, isBroken, type ArmyState } from '@imp/rules/modules/army';
import { POLITICS, capitalOf, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { borders, coastTouches } from '@imp/rules/board';
import { placesOf } from '@imp/rules/modules/technology';
import { diplomacy } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import { GROUPS } from './economyKinds.ts';
import { fits } from './economyLimits.ts';
import { countOf } from './economyOrders.ts';
import { EATERS, foodBudget } from './foodBudget.ts';
import { forcesAt } from './forceOrders.ts';
import { holdSplitOf } from './holdSplit.ts';
import { lateHelp } from './lateHelp.ts';
import { homeOf } from './capitalAlarm.ts';
import { cityOf, fateWord, threatForce, threats, type City, type Threat } from './threats.ts';
import type { Point } from './forceOrders.ts';
import type { Party } from './party.ts';
import { purseOf, type Held } from './purse.ts';
import { openTechs, researchPlanOf, science, stepOf } from './researchOrders.ts';
import { lotsOf, tradePlanOf } from './tradeOrders.ts';
import { freeLabor } from './turnAhead.ts';

export interface IdleSpot {
  readonly id: 'threat' | 'hungry' | 'food' | 'capital' | 'debt' | 'science' | 'workers' | 'yard' | 'cargo';
  /** Рисунок пером: файл в `art/letter`. */
  readonly pen: string;
  readonly title: string;
  /** Вторая строка, мельче: чего и сколько. */
  readonly note?: string;
  /** Что из приказов хода поспеет только после боя. */
  readonly late?: string;
  /** О столице: крупно и первым. */
  readonly capital?: boolean;
  /** Область под угрозой. */
  readonly province?: number;
  /** Сколько простаивает, голодает или уйдёт в долг. */
  readonly count?: number;
  /** Куда ведёт касание: вкладка игры, «верфь» в «Найме», деление трюмов на «Перевозке», окно «Еда», столица или место на карте. */
  readonly to: 'Хозяйство' | 'Рынок' | 'Наука' | 'Страны' | 'yard' | 'holds' | 'capital' | Point;
}

const SPENT: Readonly<Record<Held, Exclude<IdleSpot['to'], Point>>> = { science: 'Наука', market: 'Рынок', countries: 'Страны', other: 'Хозяйство' };

/** После приказов хода в столице ни одного целого полка, новых не нанимают, а враг рядом: полк державы не из союзных в соседней области или корабль той, с кем война, в море у берега столицы. Война далеко — не повод. */
function openCapital({ me, draft, ...party }: Party): boolean {
  const seen = seenOf({ ...party, me });
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  const home = seen.board.cells[capitalOf(politics, me)];
  if (!home?.province || draft.some((o) => o.power === me && o.order === 'enlist')) return false;
  if (forcesAt(seen, me, home, draft).regiments.some((r) => !isBroken(r))) return false;
  const ties = diplomacy(seen);
  const rivals = playing(seen.board, seen.state.settings, politics).filter((p) => p !== me && !alliedWith(ties, me, p));
  return (seen.state.modules[NAVY] as NavyState).ships.some((s) => s.at !== undefined && atWar(ties, me, s.owner) && coastTouches(seen.board, home.province!, s.at)) ||
    (seen.state.modules[ARMY] as ArmyState).regiments.some((r) => rivals.includes(r.owner) && borders(seen.board, r.province, home.province!));
}

const penOf = ({ kind, fort }: City): string => `${kind}-${Math.min(3, fort)}`;

/** Самое срочное: столица — своим рисунком и первой; прочие области, которые после приказов хода не устоят, если враг ударит: одна — рисунком, несколько — одним общим, с именами. */
function weakSpots(party: Party, home: number | undefined): IdleSpot[] {
  const seen = seenOf(party);
  const weak = threats(party).filter((t, i, all) => t.falls && t.town && all.findIndex((o) => o.province === t.province) === i);
  const capital = weak.find((t) => t.province === home);
  const rest = weak.filter((t) => t !== capital);
  const [worst] = rest;
  const one = (t: Threat, title: string): IdleSpot => ({ id: 'threat', province: t.province, pen: penOf(t.city), title, note: threatForce(t), late: lateHelp(seen, party.me, party.draft, t.province), to: t.town! });
  const names = rest.slice(0, 3).map((t) => t.name).join(', ');
  return [
    ...(capital ? [{ ...one(capital, `Столица: ${fateWord(capital).toLowerCase()}`), capital: true }] : []),
    ...(rest.length > 1 ? [{ ...one(worst!, `Под угрозой областей: ${rest.length}`), note: `${names}${rest.length > 3 ? ` и ещё ${rest.length - 3}` : ''}`, late: rest.map((t) => ({ name: t.name, late: lateHelp(seen, party.me, party.draft, t.province) })).filter((t) => t.late).map((t) => `${t.name} — ${t.late}`)[0] ?? '', count: rest.length }] : worst ? [one(worst, `${fateWord(worst)}: ${worst.name}`)] : []),
  ];
}

/** `party` — с черновиком, каким он уйдёт в ход (при «Авто» — с планом бота). */
export function idleSpots(party: Party): IdleSpot[] {
  const { me, draft } = party;
  const seen = seenOf(party);
  const home = homeOf(party);
  const spots = weakSpots(party, home);
  if (!spots.some((s) => s.capital) && openCapital(party)) spots.unshift({ id: 'capital', capital: true, pen: penOf(cityOf(seen, home!)), title: 'Столица без защиты', note: 'полков нет, враг рядом', to: 'capital' });

  const { hungry, lasts } = foodBudget(seen, draft, me);
  const starving = EATERS.reduce((n, who) => n + hungry[who], 0);
  if (starving) spots.push({ id: 'hungry', pen: 'grain', title: 'Не хватит еды', note: `голодных: ${starving}`, count: starving, to: 'holds' });
  // Этот ход сыты, а на следующий запаса уже не хватит.
  else if (lasts !== null && lasts <= 1) spots.push({ id: 'food', pen: 'grain', title: 'Еда кончается', to: 'holds' });

  const { treasury, money, held } = purseOf(seen, draft, me);
  if (treasury >= 0 && money < 0) spots.push({ id: 'debt', pen: 'money', title: 'Уходим в долг', note: `не хватает: ${-money}`, count: -money, to: SPENT[held[0]!.key] });

  // При «Авто» места в науке раздаёт бот.
  const free = party.study.auto ? 0 : placesOf(science(seen, me).known) - Object.keys(researchPlanOf(seen, draft, me)).length;
  if (free > 0 && openTechs(seen, draft, me).some((id) => money >= stepOf(id))) spots.push({ id: 'science', pen: 'book', title: 'Есть место для науки', note: `свободно: ${free}`, count: free, to: 'Наука' });

  const labor = freeLabor(seen, draft, me);
  if (labor) spots.push({ id: 'workers', pen: 'peasant', title: 'Рабочие свободны', note: `без дела: ${labor}`, count: labor, to: 'Хозяйство' });

  const split = holdSplitOf(seen, draft, me);
  const left = split.rows.reduce((sum, r) => sum + r.waiting - r.loaded, 0);
  const empty = split.market - lotsOf(tradePlanOf(seen, draft, me));
  // Груз ждёт: пустые трюмы — разделить их, все заняты — нужен корабль с трюмами.
  if (left > 0 && empty > 0) spots.push({ id: 'cargo', pen: 'cargo', title: 'Груз не вывезут', note: `останется в портах: ${Math.min(left, empty)}`, count: Math.min(left, empty), to: 'holds' });
  else if (left > 0) {
    const lines = GROUPS['Флот'].kinds(seen, me).filter((k) => !k.tech && SHIPS[k.of as ShipKind].holds > 0).map((k) => ({ order: 'build', of: k.of }) as const);
    const ship = lines.some((line) => countOf(seen, draft, me, line) > 0) ? undefined
      : lines.filter((line) => fits(seen, draft, me, line, 1)).sort((a, b) => SHIPS[b.of as ShipKind].holds - SHIPS[a.of as ShipKind].holds)[0];
    if (ship) spots.push({ id: 'yard', pen: String(ship.of), title: 'Грузу нужен корабль', note: `ждёт в портах: ${left}`, count: left, to: 'yard' });
  }
  return spots;
}
