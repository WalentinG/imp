// politics: державы, малые страны (З1) и племена (Й1), их области и столицы. Берутся из настроек партии.
// В фазе victory — колонии (Й37), передача областей присоединённых стран и держав (А13, Ы32), потом победа по областям (Я1–Я4); в фазе land — захваты (Э1) и падения стран (Э4, Э5).
//
// Настройки: modules.politics = { powers: { portugal: { provinces: [1, 2], capital?: [x, y] } }, minors: { alba: { provinces: [3] } }, tribes: { aztec: { provinces: [4] } } }.
// Если держава одна и настроек нет, ей принадлежат все области карты.

import type { DeepReadonly, GameEvent } from '../../core/index.ts';
import type { Board } from '../../board/index.ts';
import { defineModule, type Settings } from '../../engine/index.ts';
import type { Captured } from '../army/api.ts';
import type { Joined } from '../diplomacy/api.ts';
import { POLITICS, capitalOf, minorsLeft, playing, provincesHeld, provincesToWin, startingPolitics, tribesOnMap, type Annexed, type Colonized, type Fallen, type Freed, type PoliticsState, type Won } from './api.ts';

export type { PoliticsSettings } from './api.ts';

/** А13, Ы32: области страны или державы переходят державе, столица становится обычным городом. Земля и порты — у civilians, они остаются как были. */
function annex(state: DeepReadonly<PoliticsState>, { power, minor }: Joined, powers: readonly string[], out: GameEvent[]): PoliticsState {
  const provinces = Object.keys(state.owners).map(Number).filter((p) => state.owners[p] === minor);
  const union = powers.includes(minor);
  const { [minor]: _, ...capitals } = state.capitals;
  out.push({ type: 'politics/annexed', data: { power, minor, provinces, ...(union ? { union } : {}) } satisfies Annexed });
  // Запись о столице державы остаётся, как у павшей: по ней `playing` её и исключает (Ы33).
  const next = { ...state, owners: { ...state.owners, ...Object.fromEntries(provinces.map((p) => [p, power])) }, capitals: union ? state.capitals : capitals };
  // Й44: колонии присоединённой державы — у новой.
  return Object.keys(state.colonies).filter((tribe) => state.colonies[tribe] === minor).reduce((s: PoliticsState, tribe) => colonize(s, { power, minor: tribe }, out), next);
}

/** Э4, Э5: кто после боёв хода остался без столицы. Остальные области павших — ничьи; запись о столице державы остаётся. Й43, Й44: павшая колония — уже не колония, а колонии павшего хозяина снова племена. */
function fall(board: Board, settings: Settings, before: DeepReadonly<PoliticsState>, owners: PoliticsState['owners'], out: GameEvent[]): PoliticsState {
  const minors = minorsLeft(settings, before);
  const capital = (country: string): number => board.cells[capitalOf(before, country)]!.province;
  const fallen = [...playing(board, settings, before), ...minors].filter((country) => owners[capital(country)] !== country);
  const provinces = Object.keys(owners).map(Number);
  for (const country of fallen)
    out.push({ type: 'politics/fallen', data: { country, power: owners[capital(country)]!, provinces: provinces.filter((p) => owners[p] === country) } satisfies Fallen });
  const colonies = Object.entries(before.colonies).filter(([tribe]) => !fallen.includes(tribe));
  out.push(...colonies.filter(([, host]) => fallen.includes(host)).map(([tribe]) => ({ type: 'politics/freed', data: { tribe } satisfies Freed })));
  return {
    ...before,
    colonies: Object.fromEntries(colonies.filter(([, host]) => !fallen.includes(host))),
    owners: Object.fromEntries(provinces.filter((p) => !fallen.includes(owners[p]!)).map((p) => [p, owners[p]!])),
    capitals: Object.fromEntries(Object.entries(before.capitals).filter(([country]) => !(minors.includes(country) && fallen.includes(country)))),
  };
}

/** Й37: согласившееся племя — колония: области и столица за ним, хозяин — держава. */
function colonize(state: DeepReadonly<PoliticsState>, { power, minor: tribe }: Joined, out: GameEvent[]): PoliticsState {
  out.push({ type: 'politics/colonized', data: { power, tribe } satisfies Colonized });
  return { ...(state as PoliticsState), colonies: { ...state.colonies, [tribe]: power } };
}

export const politics = defineModule<PoliticsState>({
  id: POLITICS,
  init: ({ board, settings }) => startingPolitics(board, settings),

  phases: {
    victory: ({ self, board, settings, events }) => {
      const out: GameEvent[] = [];
      let state = self as PoliticsState;
      const tribes = tribesOnMap(settings);
      for (const { data } of events.filter((e) => e.type === 'diplomacy/joined')) state = tribes.includes((data as Joined).minor) ? colonize(state, data as Joined, out) : annex(state, data as Joined, settings.powers, out);
      if (state.winner || settings.powers.length === 1) return { state, events: out }; // Я3, Я4
      const needed = provincesToWin(board, settings); // Й2
      const held = (power: string): number => provincesHeld(settings, state, power);
      const winner = settings.powers.find((p) => held(p) >= needed);
      if (winner) {
        out.push({ type: 'politics/won', data: { power: winner, provinces: held(winner), needed } satisfies Won });
        state = { ...state, winner };
      }
      return { state, events: out };
    },

    // Э1: область переходит со всем, что на ней: земля у civilians записана по клеткам и не меняется.
    land: ({ self, board, settings, events }) => {
      const taken = events.filter((e) => e.type === 'army/captured').map((e) => e.data as Captured);
      if (!taken.length) return {};
      const owners = { ...self.owners, ...Object.fromEntries(taken.map((c) => [c.province, c.power])) };
      const out: GameEvent[] = taken.map((data) => ({ type: 'politics/captured', data }));
      return { state: fall(board, settings, self, owners, out), events: out };
    },
  },
});
