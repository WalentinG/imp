// politics: державы и малые страны (З1), их области и столицы. Берутся из настроек партии.
// В фазе victory — передача областей присоединённых стран (А13), потом победа по областям (Я1–Я4); в фазе land — захваты (Э1).
//
// Настройки: modules.politics = { powers: { portugal: { provinces: [1, 2], capital?: [x, y] } }, minors: { alba: { provinces: [3] } } }.
// Если держава одна и настроек нет, ей принадлежат все области карты.

import type { DeepReadonly, GameEvent } from '../../core/index.ts';
import { defineModule } from '../../engine/index.ts';
import type { Captured } from '../army/api.ts';
import type { Joined } from '../diplomacy/api.ts';
import { POLITICS, provincesToWin, startingPolitics, type Annexed, type PoliticsState, type Won } from './api.ts';

export type { PoliticsSettings } from './api.ts';

/** А13: области страны переходят державе, столица становится обычным городом. Земля и порты — у civilians, они остаются как были. */
function annex(state: DeepReadonly<PoliticsState>, { power, minor }: Joined, out: GameEvent[]): PoliticsState {
  const provinces = Object.keys(state.owners).map(Number).filter((p) => state.owners[p] === minor);
  const { [minor]: _, ...capitals } = state.capitals;
  out.push({ type: 'politics/annexed', data: { power, minor, provinces } satisfies Annexed });
  return { ...state, owners: { ...state.owners, ...Object.fromEntries(provinces.map((p) => [p, power])) }, capitals };
}

export const politics = defineModule<PoliticsState>({
  id: POLITICS,
  init: ({ board, settings }) => startingPolitics(board, settings),

  phases: {
    victory: ({ self, board, settings, events }) => {
      const out: GameEvent[] = [];
      let state = self as PoliticsState;
      for (const event of events) if (event.type === 'diplomacy/joined') state = annex(state, event.data as Joined, out);
      if (state.winner || settings.powers.length === 1) return { state, events: out }; // Я3, Я4
      const needed = provincesToWin(board);
      const held = (power: string): number => Object.values(state.owners).filter((owner) => owner === power).length;
      const winner = settings.powers.find((p) => held(p) >= needed);
      if (winner) {
        out.push({ type: 'politics/won', data: { power: winner, provinces: held(winner), needed } satisfies Won });
        state = { ...state, winner };
      }
      return { state, events: out };
    },

    // Э1: область переходит со всем, что на ней: земля у civilians записана по клеткам и не меняется.
    land: ({ self, events }) => {
      const taken = events.filter((e) => e.type === 'army/captured').map((e) => e.data as Captured);
      if (!taken.length) return {};
      const owners = { ...self.owners, ...Object.fromEntries(taken.map((c) => [c.province, c.power])) };
      return { state: { ...(self as PoliticsState), owners }, events: taken.map((data) => ({ type: 'politics/captured', data })) };
    },
  },
});
