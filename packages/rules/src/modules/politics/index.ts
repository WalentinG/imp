// politics: державы и малые страны (З1), их области и столицы. Берутся из настроек партии
// и до присоединений и войны в ходе игры не меняются. В фазе victory — победа по областям (Я1–Я4).
//
// Настройки: modules.politics = { powers: { portugal: { provinces: [1, 2], capital?: [x, y] } }, minors: { alba: { provinces: [3] } } }.
// Если держава одна и настроек нет, ей принадлежат все области карты.

import { defineModule } from '../../engine/index.ts';
import { POLITICS, provincesToWin, startingPolitics, type PoliticsState, type Won } from './api.ts';

export type { PoliticsSettings } from './api.ts';

export const politics = defineModule<PoliticsState>({
  id: POLITICS,
  init: ({ board, settings }) => startingPolitics(board, settings),

  phases: {
    victory: ({ self, board, settings }) => {
      if (self.winner || settings.powers.length === 1) return {}; // Я3, Я4
      const needed = provincesToWin(board);
      const held = (power: string): number => Object.values(self.owners).filter((owner) => owner === power).length;
      const power = settings.powers.find((p) => held(p) >= needed);
      if (!power) return {};
      return { state: { ...self, winner: power }, events: [{ type: 'politics/won', data: { power, provinces: held(power), needed } satisfies Won }] };
    },
  },
});
