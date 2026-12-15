// Этап plantTint: оттенок каждого растения. Темнее в глубине леса, светлее на кромке со стороны солнца,
// плюс небольшой разброс оттенка от дерева к дереву. Положение деревьев не меняет: при смене настроек света
// лес не пересаживается.

import { stage } from '../../core/config.js';
import type { Field, Item, Tint } from '../../core/contracts.js';
import type { Ctx } from '../../core/context.js';
import type { ForestLightConfig } from './config.js';

export function plantTints(c: Ctx, F: ForestLightConfig, density: Field, items: readonly Item[]): Tint[] {
  const { h2, fbm2 } = c.noise;
  return items.map((it): Tint => {
    const { x, z } = it, d = it.density ?? 0;
    // солнце слева сверху: если там лес реже, дерево стоит на освещённой кромке
    const p = fbm2(x * 0.6 + 20, z * 0.6 + 3) - 0.5, sun = Math.max(0, d - density(x - 0.4, z - 0.22));
    const L = 1.04 - F.innerDark * d + F.sunEdge * sun + (h2(Math.floor(x * 97), Math.floor(z * 89)) - 0.5) * 0.04;
    return [L * (1 + p * F.tint * 2), L * (1 + p * F.tint * 0.6), L * (1 - p * F.tint * 1.5)];
  });
}

export const plantTintStage = stage({
  name: 'plantTint',
  deps: ['forestField', 'forest', 'undergrowth'],
  params: (o) => o.config.forest.light,
  run: (i, p, c) => ({ forest: plantTints(c, p, i.forestField.density, i.forest.items), undergrowth: plantTints(c, p, i.forestField.density, i.undergrowth.items) }),
});
