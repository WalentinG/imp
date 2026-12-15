// Партия этапа 5б: шесть учёных ботов, вся партия по годам — 250 ходов. Журнал открытий текстом: npm run journal:scholars.
import { pathToFileURL } from 'node:url';
import { TECH_IDS } from '../src/content/index.ts';
import type { Game, GameEvent } from '../src/index.ts';
import { sci, shelf } from './helpers.ts';
import { botGame } from './journal4.ts';
import { playScience } from './journal5.ts';
import { scholarBot } from './scholar.ts';
import { SIX } from './six.ts';

export const TURNS = 250;
/** На каких ходах журнал показывает, сколько у кого наук и денег. */
const MARKS = [25, 50, 75, 100, 150, 200, 250];

/** `done` — на каком ходу держава прошла всё дерево; `text` — открытия, срезы по ходам и итог. */
export function playScholars(game = botGame(), turns = TURNS): { game: Game; events: GameEvent[]; done: Record<string, number>; text: string } {
  const done: Record<string, number> = {};
  const marks: string[] = [];
  const played = playScience(game, turns, (before, after) => {
    const { turn } = before.state;
    for (const power of SIX) if (sci(after, power).known.length === TECH_IDS.length) done[power] ??= turn;
    if (MARKS.includes(turn)) marks.push(`  ход ${turn}: ${SIX.map((power) => `${power} ${sci(after, power).known.length} и $${shelf(after, power).money}`).join('; ')}`);
  }, scholarBot);
  const end = SIX.map((power) => `  ${power}: ${done[power] ? `всё дерево к ходу ${done[power]}` : `наук ${sci(played.game, power).known.length}`}`);
  return { ...played, done, text: [played.text, '', 'Наук и денег', ...marks, '', 'Итог', ...end].join('\n') };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(playScholars().text);
