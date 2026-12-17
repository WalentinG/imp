// Науки и Новый Свет (Й46, Й47, Й49): какие науки есть на карте, кто их предшественники и какой товар надо найти прежде. Что держава открыла и разведала, говорит civilians.

import type { PowerId } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import { TECHS, isNewWorldTech, isTech, type Good, type TechId } from '../../content/index.ts';
import type { ReadCtx, Settings } from '../../engine/index.ts';
import { CIVILIANS, hiddenFrom, knownDeposits, type CiviliansState } from '../civilians/api.ts';
import { newWorld } from '../politics/api.ts';

/** Й47: есть ли такая наука в этой партии. */
export const techHere = (settings: Settings, name: string): name is TechId => isTech(name) && (!isNewWorldTech(name) || newWorld(settings).size > 0);

/** Й47, Й49: предшественники науки в этой партии. */
export const needsHere = (settings: Settings, id: TechId): readonly TechId[] => [...TECHS[id].needs, ...(newWorld(settings).size ? (TECHS[id].newWorldNeeds ?? []) : [])];

const inSight = new WeakMap<Board, readonly (readonly [CellId, Good])[]>();

/** Клетки с товаром, который виден без разведки; считаются один раз на карту. */
function goodsInSight(board: Board): readonly (readonly [CellId, Good])[] {
  let goods = inSight.get(board);
  if (!goods) inSight.set(board, (goods = board.cells.flatMap(({ id, terrain }) => (terrain?.resource && !terrain.needsSurvey ? [[id, terrain.resource as Good] as const] : []))));
  return goods;
}

/** Й46: товары, которые держава нашла: клетка открыта, а руда под ней разведана. */
function foundGoods({ board, settings, read }: ReadCtx, power: PowerId): Set<Good> {
  const land = read<CiviliansState>(CIVILIANS);
  const hidden = hiddenFrom(board, settings, land, power);
  const open = goodsInSight(board).filter(([id]) => !hidden.has(id));
  return new Set([...open.map(([, good]) => good), ...Object.values(knownDeposits(land, power))]);
}

/** Й46: один из каких товаров надо найти прежде этой науки; null — условия нет, оно выполнено или на карте нет Нового Света (Й47). */
export function unfound(ctx: ReadCtx, power: PowerId, id: TechId): readonly Good[] | null {
  const { found } = TECHS[id];
  if (!found || !newWorld(ctx.settings).size) return null;
  const own = foundGoods(ctx, power);
  return found.some((good) => own.has(good)) ? null : found;
}
