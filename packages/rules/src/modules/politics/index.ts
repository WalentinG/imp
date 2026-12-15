// politics: державы и малые страны (З1), их области и столицы. Берутся из настроек партии
// и до присоединений и войны в ходе игры не меняются.
//
// Настройки: modules.politics = { powers: { portugal: { provinces: [1, 2], capital?: [x, y] } }, minors: { alba: { provinces: [3] } } }.
// Если держава одна и настроек нет, ей принадлежат все области карты.

import { defineModule } from '../../engine/index.ts';
import { POLITICS, startingPolitics, type PoliticsState } from './api.ts';

export type { PoliticsSettings } from './api.ts';

export const politics = defineModule<PoliticsState>({
  id: POLITICS,
  init: ({ board, settings }) => startingPolitics(board, settings),
});
