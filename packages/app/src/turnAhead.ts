// Наука плана с накопленным, шансом и сроком — для итога хода; свободный труд мастерских — для письма «Перед концом хода». DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { RECIPES, RECIPE_IDS, type TechId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { turnsWord } from './cellFacts.ts';
import type { Draft } from './draft.ts';
import { labor } from './economyNeeds.ts';
import { reach } from './economyLimits.ts';
import { countOf } from './economyOrders.ts';
import { titled } from './economyParts.ts';
import { projectOf } from './scienceSum.ts';
import { word } from './words.ts';

export interface Study {
  readonly tech: TechId;
  readonly title: string;
  readonly note: string;
  /** Накоплено до хода, после хода и сколько нужно наверняка. */
  readonly bar: { readonly was: number; readonly will: number; readonly of: number };
}

/** Наука плана: накоплено, вклад хода с прибавкой (У12), шанс хода и срок, когда открытие наверняка (У8). Числа те же, что на экране «Наука». */
export function studiesOf(seen: Game, me: PowerId, plan: Readonly<Record<string, number | undefined>>): Study[] {
  return Object.entries(plan).filter(([, pay]) => (pay ?? 0) > 0).map(([id, pay]) => {
    const tech = id as TechId;
    const { was, of, gain, chance, turns } = projectOf(seen, me, tech, pay!);
    return { tech, title: titled(word('tech', tech)), note: `шанс ${chance}% · наверняка через ${turnsWord(turns ?? 1)}`, bar: { was, will: Math.min(of, was + gain), of } };
  });
}

/** Свободный труд, которому есть из чего работать: ни одна мастерская не может больше — 0. */
export function freeLabor(seen: Game, draft: Draft, me: PowerId): number {
  const { have, asked } = labor(seen, draft, me);
  const open = RECIPE_IDS.filter((id) => recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id));
  const more = open.some((id) => RECIPES[id].labor <= have - asked && reach(seen, draft, me, id).can > countOf(seen, draft, me, { order: 'produce', of: id }));
  return more ? have - asked : 0;
}
