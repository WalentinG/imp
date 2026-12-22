// Числа науки на экране: цена для своей державы, вклад, шанс и самое долгое число ходов. Считает движок (`priceOf`, `projectOf`: У8, У9, У12, У30, У31), своих копий формул здесь нет. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import { TECHNOLOGY, priceOf, projectOf as rulesProject, type Project as RulesProject, type TechPrice, type TechnologyState } from '@imp/rules/modules/technology';

const all = (seen: Game): TechnologyState => seen.state.modules[TECHNOLOGY] as TechnologyState;

/** Цена науки для державы сейчас и из чего сложилась скидка (У30). Чужие науки движок от игрока не прячет (`seenBy`). */
export const techPrice = (seen: Game, me: PowerId, id: TechId): TechPrice => priceOf(all(seen), me, id, seen.state.turn);

export interface Project extends RulesProject {
  /** Шанс открыть в этот ход, проценты. */
  readonly chance: number;
  /** Самое долгое — столько ходов при том же вкладе; `null` — проект стоит. */
  readonly turns: number | null;
}

/** Самое долгое число ходов: движок ход за ходом, пока накопленного не хватит; цена за это время ещё падает. */
function longest(state: TechnologyState, me: PowerId, id: TechId, money: number, turn: number): number {
  let own = state[me]!;
  for (let n = 1; ; n++) {
    const { was, gain, of } = rulesProject({ ...state, [me]: own }, me, id, money, turn + n - 1);
    if (was + gain >= of) return n;
    own = { ...own, saved: { ...own.saved, [id]: was + gain } };
  }
}

/** Проект своей державы при вкладе `money` долларов за ход. */
export function projectOf(seen: Game, me: PowerId, id: TechId, money: number): Project {
  const project = rulesProject(all(seen), me, id, money, seen.state.turn);
  const { was, of, gain } = project;
  const sure = was + gain >= of;
  return {
    ...project,
    chance: sure ? 100 : gain ? Math.max(1, Math.round((gain * 100) / (of - was))) : 0,
    turns: sure || gain ? longest(all(seen), me, id, money, seen.state.turn) : null,
  };
}
