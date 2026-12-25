// Случай в бою (Ч17): удар гуляет вокруг среднего, изредка выходит слабым или метким.

import type { Rng } from '../../core/index.ts';
import { LUCK } from '../../content/index.ts';
import type { Luck } from './api.ts';
import type { Roll } from './battle.ts';

/** Кубик одного боя: `roll` отдают в `battle`, `luck` считает слабые и меткие удары сторон. */
export function diceOf(rng: Rng): { readonly roll: Roll; readonly luck: Luck } {
  const luck = { attacker: { strong: 0, weak: 0 }, defender: { strong: 0, weak: 0 } };
  const roll: Roll = (blow, attacker) => {
    if (!blow) return 0;
    const side = luck[attacker ? 'attacker' : 'defender'];
    const chance = rng.int(LUCK.odds);
    if (chance === 0) side.weak++;
    if (chance === 1) side.strong++;
    const force = chance === 0 ? LUCK.weak : chance === 1 ? LUCK.strong : 100 - LUCK.spread + rng.int(2 * LUCK.spread + 1);
    return Math.max(1, Math.round((blow * force) / 100));
  };
  return { roll, luck };
}
