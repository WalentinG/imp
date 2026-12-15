// Состав леса: доля хвойных в точке и выбор набора деревьев. О картинках не знает, только о названиях наборов.

import type { ForestSample } from '../../core/contracts.js';
import type { Ctx } from '../../core/context.js';
import { ss } from '../../core/noise.js';
import type { TreePoolName } from './assets.js';
import type { ForestCompositionConfig } from './config.js';

/**
 * Доля хвойных от 0 до 1: крупные области по шуму, выше в горах и в поясе предгорий, плюс местный разброс.
 * Поэтому породы идут пятнами, а не перемешаны ровно по всей карте.
 */
export function coniferShare(c: Ctx, cfg: Pick<ForestCompositionConfig, 'coniferBias'>, x: number, z: number, s: ForestSample, extra = 0): number {
  const { fbm2 } = c.noise;
  const cn = ss(0.42, 0.62, fbm2(x * 0.21 + 300, z * 0.21 + 77));
  return Math.max(0, Math.min(1, cn * 0.9 + cfg.coniferBias + ss(0.4, 0.75, s.height) + (s.foothill > s.region * 0.6 ? 0.7 : 0) + (fbm2(x * 0.5 + 30, z * 0.5 + 2) - 0.5) * 0.7 + extra));
}

/** Какая группа стоит в ядре леса. */
export function groupPool(conifer: number, cfg: ForestCompositionConfig): TreePoolName {
  return conifer > cfg.groupMix[1] ? 'group.conifer' : conifer < cfg.groupMix[0] ? 'group.broadleaf' : 'group.mixed';
}

/**
 * Какое отдельное дерево стоит в точке. Три случайных числа от 0 до 1: uKind решает хвойное или лиственное,
 * uAge молодое или взрослое, u редкие случаи (сухое дерево, ива у воды).
 */
export function treePool(s: ForestSample, conifer: number, uKind: number, uAge: number, u: number, cfg: ForestCompositionConfig): TreePoolName {
  if (u < cfg.dryShare) return 'dry';
  const con = uKind < conifer;
  // у реки половина лиственных это ивы
  if (!con && s.riverDist < 0.75 && u < 0.5) return 'riverside';
  // в глубине леса взрослых больше
  const adult = uAge < cfg.bigShare + s.density * 0.6;
  return con ? (adult ? 'conifer.adult' : 'conifer.young') : adult ? 'broadleaf.adult' : 'broadleaf.young';
}
