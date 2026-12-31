// Кому не хватит еды и кого не кормить (Ш16): стол державы в порядке движка, приказ `ration` и сколько ходов каждый протянет. DOM нет.
import type { Game, Order, PowerId } from '@imp/rules';
import { HUNGER_LOSS, SHIP_HUNGER } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import type { Draft } from './draft.ts';

export interface Eater {
  readonly id: string;
  readonly group: 'ships' | 'regiments';
  readonly kind: string;
  /** Через сколько голодных ходов погибнет; рабочий — в этот же (Е5). */
  readonly turns: number;
}

const given = (draft: Draft, me: PowerId): Order | undefined => draft.find((o) => o.power === me && o.order === 'ration');
/** Кому игрок велел еду в последнюю очередь. */
export const lastOf = (draft: Draft, me: PowerId): readonly string[] => (given(draft, me)?.last as string[] | undefined) ?? [];
const turnsLeft = (hurt: number, hunger: number): number => Math.ceil((100 - hurt) / hunger);

/** Корабли и полки, которые сядут за стол в этот ход: распущенные уже не едят. */
export function troopsOf(seen: Game, draft: Draft, me: PowerId): Eater[] {
  const gone = new Set(draft.flatMap((o) => (o.order === 'scrap' ? (o.ships as string[]) : o.order === 'demob' ? (o.regiments as string[]) : [])));
  const { ships } = seen.state.modules[NAVY] as NavyState;
  const { regiments } = seen.state.modules[ARMY] as ArmyState;
  const mine = (f: { id: string; owner: string }): boolean => f.owner === me && !gone.has(f.id);
  return [
    ...ships.filter(mine).map(({ id, kind, damage }) => ({ id, group: 'ships' as const, kind, turns: turnsLeft(damage, SHIP_HUNGER) })),
    ...regiments.filter(mine).map(({ id, kind, losses }) => ({ id, group: 'regiments' as const, kind, turns: turnsLeft(losses, HUNGER_LOSS) })),
  ];
}

/** Кто останется голодным, если еды на `food` едоков: сперва едят корабли и полки, потом названные последними — в том же порядке. */
export function starving(troops: readonly Eater[], last: readonly string[], food: number): Eater[] {
  const late = new Set(last);
  return [...troops.filter(({ id }) => !late.has(id)), ...troops.filter(({ id }) => late.has(id))].slice(Math.max(0, food));
}

/** Касание едока: сытый уступает еду, и ест слабейший из голодных; голодный ест, и уступает ему самый крепкий. Нечем меняться — прежний черновик. */
export function swapped(draft: Draft, me: PowerId, troops: readonly Eater[], hungry: readonly Eater[], id: string): Draft {
  const now = new Set(hungry.map((e) => e.id));
  const fed = troops.filter((e) => !now.has(e.id));
  const other = now.has(id)
    ? [...fed].reverse().sort((a, b) => b.turns - a.turns)[0]
    : [...hungry].sort((a, b) => a.turns - b.turns)[0];
  if (!other) return draft;
  const [out, into] = now.has(id) ? [id, other.id] : [other.id, id];
  const last = [...hungry.map((e) => e.id).filter((name) => name !== out), into];
  return [...draft.filter((o) => o !== given(draft, me)), { power: me, order: 'ration', last }];
}
