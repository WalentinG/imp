// Улучшить сразу нескольких (Ш12, Щ9): по приказу на каждый новый вид. DOM здесь нет.
import type { Game, PowerId } from '@imp/rules';
import type { Bundle } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { refitToggle, regimentTarget, upgradeToggle, type Toggle } from './bookRows.ts';
import type { Draft } from './draft.ts';
import type { Key } from './forceOrders.ts';

/** Корабли в один вид: черновик собирается по одному, ответ движка — на всех сразу. */
function refitAll(seen: Game, me: PowerId, draft: Draft, ships: readonly Ship[]): Toggle {
  const steps: Toggle[] = [];
  for (const ship of ships) steps.push(refitToggle(seen, me, steps.at(-1)?.next ?? draft, ship)!);
  const last = steps.at(-1)!;
  const cost = Object.fromEntries(Object.entries(last.cost).map(([good, n]) => [good, (n ?? 0) * steps.length])) as Bundle;
  return { ...last, cost };
}

/** Кого из названных можно улучшить, разложены по новым видам; некого — пусто. */
export function betterToggles(seen: Game, me: PowerId, draft: Draft, key: Key, list: readonly (Ship | Regiment)[]): Toggle[] {
  const target = (item: Ship | Regiment): string | undefined =>
    key === 'ships' ? refitToggle(seen, me, draft, item as Ship)?.to : regimentTarget(seen, me, (item as Regiment).kind) === item.kind ? undefined : regimentTarget(seen, me, (item as Regiment).kind);
  const kinds = [...new Set(list.map(target))].filter((to) => to !== undefined);
  return kinds.map((to) => {
    const mine = list.filter((item) => target(item) === to);
    return key === 'ships' ? refitAll(seen, me, draft, mine as Ship[]) : upgradeToggle(seen, me, draft, mine as Regiment[])!;
  });
}
