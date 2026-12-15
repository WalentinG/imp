// Партия этапа 5а: шесть держав, 60 ходов, пять вкладывают в науку, шестая держит проекты с нулём.
// Журнал открытий текстом: npm run journal:science.
import { pathToFileURL } from 'node:url';
import { START_STOCK } from '../src/content/index.ts';
import { resolveTurn, type Game, type GameEvent, type Order } from '../src/index.ts';
import type { Learned } from '../src/modules/technology/api.ts';
import { sci, shelf } from './helpers.ts';
import { study } from './scholar.ts';
import { SIX, six } from './six.ts';

export const TURNS = 60;
/** Держава без денег на науку. */
export const POOR = 'sweden';
/** Денег с запасом: больше двух цен всего дерева ($42 400) не потратить. */
export const scienceGame = (): Game => six({ stock: { start: { ...START_STOCK, money: 50_000 } } });

const scholar = (game: Game, power: string): Order[] => study(game, power, power !== POOR);

const of = (events: readonly GameEvent[], type: string): any[] => events.filter((e) => e.type === type).map((e) => e.data);

/**
 * Играет `turns` ходов; в журнале — ходы, где что-то открыто. `seen` получает партию до и после хода и его события,
 * `orders` — приказы державы на ход.
 */
export function playScience(
  game: Game,
  turns = TURNS,
  seen: (before: Game, after: Game, events: readonly GameEvent[]) => void = () => {},
  orders: (game: Game, power: string) => Order[] = scholar,
): { game: Game; events: GameEvent[]; text: string } {
  const events: GameEvent[] = [];
  const text: string[] = [];
  for (let i = 0; i < turns; i++) {
    const before = game;
    const result = resolveTurn(before, SIX.flatMap((power) => orders(before, power)));
    game = result.game;
    events.push(...result.events);
    seen(before, game, result.events);
    const learned = of(result.events, 'technology/learned') as Learned[];
    const news = SIX.map((power) => [power, learned.filter((d) => d.power === power).map((d) => d.tech).join(', ')]).filter(([, techs]) => techs);
    if (news.length) text.push(`Ход ${before.state.turn}, ${before.state.year} год. ${news.map(([power, techs]) => `${power}: ${techs}`).join('; ')}`);
  }
  return { game, events, text: text.join('\n') };
}

/** Итог: сколько наук открыто, сколько потрачено и что ещё в работе. */
export const scienceSummary = (game: Game): string =>
  ['Итог', ...SIX.map((power) => {
    const { known, plan, saved } = sci(game, power);
    const going = Object.keys(plan).map((id) => `${id} ${saved[id as keyof typeof saved] ?? 0}`).join(', ');
    return `  ${power}: наук ${known.length}, потрачено $${shelf(scienceGame(), power).money - shelf(game, power).money}; в работе ${going}`;
  })].join('\n');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { game, text } = playScience(scienceGame());
  console.log(`${text}\n\n${scienceSummary(game)}`);
}
