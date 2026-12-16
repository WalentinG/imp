// Кого показать на вкладке «Страны»: малые страны, племена и колонии, о которых игрок знает. DOM здесь нет.
import type { Game, PowerId } from '@imp/rules';
import { POLITICS, minorsLeft, newWorld, tribesOnMap, type PoliticsState } from '@imp/rules/modules/politics';

export interface Realms {
  readonly minors: readonly string[];
  /** Независимые племена, чья столица открыта: с ними можно иметь дело (Й14). */
  readonly tribes: readonly string[];
  /** Племена, от которых открыта только часть земли без столицы. */
  readonly distant: readonly string[];
  /** Й37: колонии, о которых игрок знает, и их хозяева. */
  readonly colonies: readonly { readonly tribe: string; readonly host: PowerId }[];
  /** Есть ли на карте Новый Свет. */
  readonly overseas: boolean;
}

/** `seen` — партия глазами игрока: неизвестных племён в ней нет. */
export function realmsOf(seen: Game): Realms {
  const { settings, modules } = seen.state;
  const { owners, capitals, colonies } = modules[POLITICS] as PoliticsState;
  const left = minorsLeft(settings, modules[POLITICS] as PoliticsState);
  const all = tribesOnMap(settings);
  const free = all.filter((tribe) => !(tribe in colonies));
  const holders = new Set(Object.values(owners));
  return {
    minors: left.filter((id) => !all.includes(id)),
    tribes: free.filter((tribe) => left.includes(tribe)),
    distant: free.filter((tribe) => !(tribe in capitals) && holders.has(tribe)),
    colonies: all.filter((tribe) => tribe in colonies).map((tribe) => ({ tribe, host: colonies[tribe]! })),
    overseas: newWorld(settings).size > 0,
  };
}
