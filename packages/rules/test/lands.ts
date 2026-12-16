// Карта тестов дипломатии: Португалия и Испания, малые страны Альба (область 2, город Порту) и Берн (области 4 и 5).
import type { Mission } from '../src/content/index.ts';
import { createGame, resolveTurn, type Game, type GameEvent, type Order } from '../src/index.ts';
import { pairKey, type DiplomacyState } from '../src/modules/diplomacy/api.ts';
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

type Tied = 'relations' | 'missions' | 'aid';
type Part = { [K in Tied]?: Record<string, DiplomacyState[K][string]> };
/** Дипломатия с подменой: ties(game, { missions: { spain: { alba: 'embassy' } } }). */
export const ties = (game: Game, part: Part): Game =>
  patch(game, 'diplomacy', { ...dip(game), ...Object.fromEntries((['relations', 'missions', 'aid'] as const).map((key) => [key, { ...dip(game)[key], ...part[key] }])) });

/** Войны идут с самого начала: warring(game, ['spain', 'portugal']). */
export const warring = (game: Game, ...wars: [string, string][]): Game => patch(game, 'diplomacy', { ...dip(game), wars });
/** Приказы `war` и `peace`: foe('spain'), foe('spain', 'peace'). */
export const foe = (to: string, order: 'war' | 'peace' = 'war', power = 'portugal'): Order => ({ power, order, to });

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

/** Союзы с начала: allied(game, ['portugal', 'spain']). */
export const allied = (game: Game, ...pairs: [string, string][]): Game => patch(game, 'diplomacy', { ...dip(game), alliances: pairs.map(([a, b]) => pairKey(a, b)) });
/** Отношения держав: standings(game, { 'portugal|spain': 60 }). */
export const standings = (game: Game, part: Record<string, number>): Game => patch(game, 'diplomacy', { ...dip(game), standing: { ...dip(game).standing, ...part } });
