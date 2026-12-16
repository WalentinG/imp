// Партия этапа 6б: бот-дипломат против пяти прежних ботов, до победы. Журнал текстом: npm run journal:diplomat.
import { pathToFileURL } from 'node:url';
import { resolveTurn, type Game, type GameEvent } from '../src/index.ts';
import { minorsLeft } from '../src/modules/politics/api.ts';
import { bot } from './bot.ts';
import { diplomat } from './diplomat.ts';
import { pol, shelf } from './helpers.ts';
import { dip, said } from './lands.ts';
import { SIX } from './six.ts';
import { twelve } from './twelve.ts';

export const DIPLOMAT = SIX[0];
/** Позже этого хода победа не в счёт (раздел 10 свода). */
export const LIMIT = 150;
export const SEEDS = [1, 2, 3] as const;

const TITLE: Readonly<Record<string, string>> = { consulate: 'консульство', embassy: 'посольство' };

function line({ type, data }: GameEvent): string | null {
  const d = data as any;
  switch (type) {
    case 'engine/orderRejected': return `ОТКЛОНЕНО: ${d.order.power} ${d.order.order} — ${d.reason}`;
    case 'diplomacy/orderDropped': return `ОТПАЛО: ${d.order.power} ${d.order.order} — ${d.reason}`;
    case 'diplomacy/pact': return `ПАКТ: ${d.minor}`;
    case 'diplomacy/opened': return `${TITLE[d.mission]}: ${d.minor}`;
    case 'politics/annexed': return `ПРИСОЕДИНЕНА ${d.minor}, области ${d.provinces.join(', ')}`;
    case 'politics/won': return `ПОБЕДА: ${d.power}, областей ${d.provinces} из нужных ${d.needed}`;
    default: return null;
  }
}

/** Отношения дипломата с оставшимися странами. */
const relations = (game: Game): string =>
  minorsLeft(game.state.settings, pol(game)).map((minor) => `${minor} ${dip(game).relations[DIPLOMAT]![minor]}`).join(', ');

/** Играет до победы, но не больше `turns` ходов. `won` — ход победы; в журнале — ходы с событиями и каждый десятый. */
export function playDiplomat(game: Game, turns = LIMIT): { game: Game; events: GameEvent[]; won: number | null; text: string } {
  const events: GameEvent[] = [];
  const text: string[] = [];
  let won: number | null = null;
  for (let i = 0; i < turns && won === null; i++) {
    const { turn, year } = game.state;
    const result = resolveTurn(game, SIX.flatMap((power) => (power === DIPLOMAT ? diplomat(game, power) : bot(game, power))));
    game = result.game;
    events.push(...result.events);
    if (said(result.events, 'politics/won').length) won = turn;
    const lines = result.events.map(line).filter((l) => l !== null);
    if (lines.length || turn % 10 === 0)
      text.push(`Ход ${turn}, ${year} год. ${[...lines, `казна $${shelf(game, DIPLOMAT).money}`, `отношения: ${relations(game)}`].join('; ')}`);
  }
  return { game, events, won, text: text.join('\n') };
}

/** Итог: ход победы, присоединения, на что ушли деньги и что осталось у всех. */
export function diplomatSummary({ game, events, won }: ReturnType<typeof playDiplomat>): string {
  const paid = said(events, 'stock/spent').filter((c) => c.id.startsWith('diplomacy:'));
  const total = (aid: boolean): number => paid.filter((c) => c.id.startsWith('diplomacy:aid:') === aid).reduce((sum, c) => sum + c.cost.money, 0);
  const trades = said(events, 'trade/deal').filter((d) => d.seller === DIPLOMAT || d.buyer === DIPLOMAT).length;
  return [
    `  ${won ? `победа на ${won}-м ходу` : `победы нет за ${game.state.turn - 1} ходов`}: ${said(events, 'diplomacy/joined').map((d) => d.minor).join(', ')}`,
    `  сделок ${trades}, на представительства $${total(false)}, на помощь $${total(true)}`,
    `  казна: ${SIX.map((power) => `${power} $${shelf(game, power).money}`).join(', ')}`,
  ].join('\n');
}

/** Журнал партий 1, 2 и 3 текстом: его печатает `npm run journal:diplomat` и сверяет приёмка. */
export const diplomatJournal = (played: readonly ReturnType<typeof playDiplomat>[]): string =>
  played.map((p, i) => `Партия ${SEEDS[i]}\n${p.text}\nИтог партии ${SEEDS[i]}\n${diplomatSummary(p)}\n`).join('\n');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(diplomatJournal(SEEDS.map((seed) => playDiplomat(twelve(seed)))));
