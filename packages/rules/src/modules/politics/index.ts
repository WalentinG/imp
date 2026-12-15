// politics, минимум до этапа дипломатии и войны: державы, их области и столицы
// берутся из настроек партии и в ходе игры не меняются.
//
// Настройки: modules.politics = { powers: { portugal: { provinces: [1, 2], capital?: [x, y] } } }.
// Если держава одна и настроек нет, ей принадлежат все области карты.

import type { PowerId } from '../../core/index.ts';
import { cellAt, type Board, type CellId, type ProvinceId } from '../../board/index.ts';
import { defineModule } from '../../engine/index.ts';
import { POLITICS, type PoliticsState } from './api.ts';

export interface PoliticsSettings {
  readonly powers?: Readonly<Record<PowerId, { readonly provinces: readonly ProvinceId[]; readonly capital?: readonly [number, number] }>>;
}

function capitalIn(board: Board, power: PowerId, provinces: readonly ProvinceId[], given?: readonly [number, number]): CellId {
  if (given) {
    const cell = cellAt(board, given[0], given[1]);
    if (!cell || !provinces.includes(cell.province)) throw new Error(`politics: столица ${power} (${given}) не в её областях`);
    return cell.id;
  }
  const town = board.towns.find((t) => t.capital && provinces.includes(t.province));
  if (!town) throw new Error(`politics: в областях ${power} нет столицы, укажите capital`);
  return town.cell;
}

export const politics = defineModule<PoliticsState>({
  id: POLITICS,
  init: ({ board, settings }) => {
    const given = (settings.modules[POLITICS] as PoliticsSettings | undefined)?.powers;
    const all = [...board.provinces.keys()];
    if (!given && settings.powers.length > 1) throw new Error('politics: для нескольких держав нужны настройки областей');
    const state: PoliticsState = { owners: {}, capitals: {} };
    for (const power of settings.powers) {
      const own = given ? given[power] : { provinces: all };
      if (!own) throw new Error(`politics: нет областей для ${power}`);
      for (const province of own.provinces) {
        if (!board.provinces.has(province)) throw new Error(`politics: области ${province} нет на карте`);
        if (state.owners[province]) throw new Error(`politics: область ${province} отдана дважды`);
        state.owners[province] = power;
      }
      state.capitals[power] = capitalIn(board, power, own.provinces, own.capital);
    }
    for (const power of Object.keys(given ?? {}))
      if (!settings.powers.includes(power)) throw new Error(`politics: области заданы для ${power}, а такой державы нет`);
    return state;
  },
});
