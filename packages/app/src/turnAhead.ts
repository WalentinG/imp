// «Что будет и когда» на листе «Конец хода»: стройки отрядов с готовностью, наука с накопленным и сроком, простой мастерских. DOM нет.
import type { Game, Order, PowerId } from '@imp/rules';
import { RECIPES, RECIPE_IDS, TECHS, type Bundle, type Good, type TechId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { civilians } from './cellInfo.ts';
import { turnsWord } from './cellFacts.ts';
import type { Draft } from './draft.ts';
import { labor } from './economyNeeds.ts';
import { reach, leftOf } from './economyLimits.ts';
import { countOf } from './economyOrders.ts';
import { titled } from './economyParts.ts';
import { unitName, workName } from './names.ts';
import { provinceName } from './places.ts';
import { researchPlanOf, science } from './researchOrders.ts';
import { signOf } from './tapActions.ts';
import { describe, specOf } from './unitOrders.ts';
import { word } from './words.ts';

type Cell = { readonly x: number; readonly y: number };

export interface Ahead {
  /** Фигура отряда, картинка науки или мастерских — знак строки итога (`readSign`). */
  readonly sign: string;
  /** Значок работы поверх фигуры (`mapSigns.ts`). */
  readonly work?: string;
  readonly title: string;
  readonly note: string;
  /** Касание ведёт на клетку. */
  readonly cell?: Cell;
  /** Касание открывает вкладку игры. */
  readonly tab?: 'Хозяйство' | 'Наука';
  /** Наука: накоплено до хода, после хода и сколько нужно наверняка. */
  readonly bar?: { readonly was: number; readonly will: number; readonly of: number };
  /** Плохое: стоит без дела; `free` — сколько труда. */
  readonly idle?: true;
  readonly free?: number;
}

const NO_WORK = new Set(['wake', 'sleep', 'disband']);

/** Отряды: приказы черновика с работой и стройки, что уже идут. */
function works(seen: Game, draft: Draft, me: PowerId): Ahead[] {
  const land = civilians(seen);
  const at = (id: number): Cell => {
    const c = seen.board.cells[id]!;
    return { x: c.x, y: c.y };
  };
  const given = draft.filter((o): o is Order & { unit: string } => o.power === me && typeof o.unit === 'string' && !NO_WORK.has(o.order)).flatMap((o) => {
    const unit = land.units.find((u) => u.id === o.unit);
    if (!unit) return [];
    const spec = specOf(seen, o);
    const cell = typeof o.x === 'number' && typeof o.y === 'number' ? { x: o.x, y: o.y } : at(unit.cell);
    const note = !spec ? 'переход' : spec.turns <= 1 ? 'готово к следующему ходу' : `работа на ${turnsWord(spec.turns)}`;
    return [{ sign: `fig:units/${unit.kind}`, work: signOf(seen, unit, o), title: `${titled(unitName(unit.kind))}: ${describe(seen, o)}`, note, cell }];
  });
  const going = land.works.filter((w) => w.power === me).flatMap((w) => {
    const unit = land.units.find((u) => u.id === w.unit);
    const cell = seen.board.cells[w.cell]!;
    const place = cell.province ? `, ${provinceName(seen, me, cell.province)}` : '';
    return [{ sign: `fig:units/${unit?.kind ?? 'builder'}`, work: w.kind === 'level' ? 'improve' : w.kind === 'survey' ? 'prospect' : w.kind, title: `${titled(unitName(unit?.kind ?? 'builder'))}: ${workName(w.kind)}${place}`, note: `осталось ${turnsWord(w.turnsLeft)}`, cell: at(w.cell) }];
  });
  return [...given, ...going];
}

/** Наука плана: накоплено, вклад хода с прибавкой (У12), шанс хода и срок, когда открытие наверняка (У8). Чужие знания (У9) не в счёт — «≈». */
export function studiesOf(seen: Game, me: PowerId, plan: Readonly<Record<string, number | undefined>>): Ahead[] {
  const own = science(seen, me);
  const percent = own.known.reduce((sum, id) => sum + TECHS[id].boost, 100);
  return Object.entries(plan).filter(([, pay]) => (pay ?? 0) > 0).map(([id, pay]) => {
    const tech = id as TechId;
    const of = 2 * TECHS[tech].price;
    const was = own.saved[tech] ?? 0;
    const gain = Math.floor((pay! * percent) / 100);
    const chance = Math.min(100, Math.round((gain * 100) / (of - was)));
    const sure = Math.max(1, Math.ceil((of - was) / Math.max(1, gain)));
    return { sign: `tech:${tech}`, title: titled(word('tech', tech)), note: `вклад ${pay} · шанс ≈ ${chance}% · наверняка через ${turnsWord(sure)}`, tab: 'Наука' as const, bar: { was, will: Math.min(of, was + gain), of } };
  });
}

/** Мастерские: свободный труд и почему он стоит — нет сырья или план можно поднять. */
function workshops(seen: Game, draft: Draft, me: PowerId): Ahead[] {
  const { have, asked } = labor(seen, draft, me);
  const free = have - asked;
  const open = RECIPE_IDS.filter((id) => recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id));
  if (free < Math.min(...open.map((id) => RECIPES[id].labor))) return [];
  const more = open.filter((id) => reach(seen, draft, me, id).can > countOf(seen, draft, me, { order: 'produce', of: id }));
  const lack = new Set(open.flatMap((id) => (Object.entries(RECIPES[id].input as Bundle) as [Good, number][]).filter(([good, n]) => leftOf(seen, draft, me, good) < n).map(([good]) => good)));
  const note = more.length
    ? `можно сделать ещё: ${more.map((id) => word('good', RECIPES[id].output)).join(', ')}`
    : `нет сырья: ${[...lack].map((good) => word('good', good)).join(', ')}`;
  return [{ sign: 'Хозяйство', title: `Мастерские: свободно труда ${free} из ${have}`, note, tab: 'Хозяйство', idle: true, free }];
}

/** `plan` — план наук хода (при «Авто» — план бота). */
export function aheadOf(seen: Game, draft: Draft, me: PowerId, plan = researchPlanOf(seen, draft, me) as Readonly<Record<string, number | undefined>>): Ahead[] {
  return [...works(seen, draft, me), ...studiesOf(seen, me, plan), ...workshops(seen, draft, me)];
}
