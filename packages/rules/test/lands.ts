// Карта тестов дипломатии: Португалия и Испания, малые страны Альба (область 2, город Порту) и Берн (области 4 и 5).
import type { Mission } from '../src/content/index.ts';
import { createGame, resolveTurn, type Game, type GameEvent, type Order } from '../src/index.ts';
import type { DiplomacyState } from '../src/modules/diplomacy/api.ts';
import { PORTUGAL, patch } from './helpers.ts';

/** Денег хватает на всё, «дипломатический опыт» известен. */
export const lands = (modules: Record<string, unknown> = {}): Game =>
  createGame(PORTUGAL, {
    powers: ['portugal', 'spain'],
    modules: {
      politics: {
        powers: { portugal: { provinces: [1] }, spain: { provinces: [3], capital: [9, 4] } },
        minors: { alba: { provinces: [2], capital: [5, 1] }, bern: { provinces: [4, 5], capital: [3, 7] } },
      },
      stock: { start: { cloth: 4, lumber: 4, grain: 20, money: 20_000 } },
      technology: { known: ['diplomaticExpertise'] },
      ...modules,
    },
  }, 1);

export const dip = (game: Game): DiplomacyState => game.state.modules.diplomacy as DiplomacyState;

type Part = { [K in keyof DiplomacyState]?: Record<string, DiplomacyState[K][string]> };
/** Дипломатия с подменой: ties(game, { missions: { spain: { alba: 'embassy' } } }). */
export const ties = (game: Game, part: Part): Game =>
  patch(game, 'diplomacy', Object.fromEntries(Object.entries(dip(game)).map(([key, all]) => [key, { ...all, ...part[key as keyof Part] }])));

/** Приказ о стране: to('alba', 'embassy', 'spain'). */
export const to = (minor: string, order: Mission | 'join', power = 'portugal'): Order => ({ power, order, minor });

/** Приказ помощи: aid({ alba: 300 }). */
export const aid = (plan: object, power = 'portugal'): Order => ({ power, order: 'aid', plan });

/** Данные событий хода одного вида. */
export const said = (events: readonly GameEvent[], type: string): any[] => events.filter((e) => e.type === type).map((e) => e.data);
/** Ход без отклонённых приказов: партия и события. */
export function step(game: Game, orders: Order[] = []): { game: Game; events: readonly GameEvent[] } {
  const result = resolveTurn(game, orders);
  const bad = said(result.events, 'engine/orderRejected');
  if (bad.length) throw new Error(`отклонено: ${JSON.stringify(bad)}`);
  return result;
}
