// Партия карты, в которой подправлено состояние модулей: для тестов одного решения.
import type { Game, PowerId } from '@imp/rules';
import type { RegimentKind } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';

/** Та же партия с другим куском состояния модуля. */
export const patch = (game: Game, module: string, part: object): Game => ({
  ...game,
  state: { ...game.state, modules: { ...game.state.modules, [module]: { ...(game.state.modules[module] as object), ...part } } },
});

/** `count` полков державы в области. Вид не назван — войско, которое берёт и форт: лучники, а каждый третий полк, начиная со второго, — кулеврина (без пушек стену не взять, Ч9). */
export const troops = (owner: PowerId, province: number, count: number, kind?: RegimentKind): Regiment[] =>
  Array.from({ length: count }, (_, i) => {
    const of = kind ?? (i % 3 === 1 ? 'culverin' : 'bowmen');
    return { id: `${owner}-${of}-${province}-${i + 1}`, owner, kind: of, province, losses: 0, points: 0 };
  });

/** Сильное войско: мушкетёры, каждый четвёртый полк — кулеврина. С ней оно берёт форт и в десять полков (Ч9, Ч47). */
export const host = (owner: PowerId, province: number, count: number): Regiment[] => [...troops(owner, province, count - Math.ceil(count / 4), 'musketeers'), ...troops(owner, province, Math.ceil(count / 4), 'culverin')];

/** Вместо всех полков партии — эти. */
export const withArmy = (game: Game, ...regiments: Regiment[][]): Game => patch(game, 'army', { regiments: regiments.flat() });

/** Другая полка склада: сколько чего у державы. */
export const withStock = (game: Game, power: PowerId, goods: object): Game => patch(game, 'stock', { [power]: { ...(game.state.modules.stock as Record<PowerId, object>)[power], ...goods } });

/** Державе известны ещё и эти науки. */
export const withScience = (game: Game, power: PowerId, ...known: string[]): Game => patch(game, 'technology', { [power]: { known, plan: {}, saved: {} } });
