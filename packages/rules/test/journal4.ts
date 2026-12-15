// Партия шести ботов на 100 ходов и её журнал текстом (этап 4б). Печать: npm run journal:bots.
import { pathToFileURL } from 'node:url';
import { START_PRICE, type TradeGood } from '../src/content/index.ts';
import { resolveTurn, type Game, type GameEvent } from '../src/index.ts';
import type { Deal } from '../src/modules/trade/api.ts';
import { MINORS, bot } from './bot.ts';
import { shelf, trd } from './helpers.ts';
import { list } from './journal.ts';
import { SIX, six } from './six.ts';

export const TURNS = 100;
/** Чем в этой партии торгуют: остальное цены не двигает. */
const TRADED = ['cloth', 'lumber', 'paper', 'bronze', 'castIron', 'wool', 'timber', 'iron', 'copper', 'tin'] as const satisfies readonly TradeGood[];

export const botGame = (): Game => six({ trade: { minors: MINORS } });

type Tally = Record<string, number>;
const put = (tally: Tally, key: string, n: number): void => {
  tally[key] = (tally[key] ?? 0) + n;
};
const of = (events: readonly GameEvent[], type: string): any[] => events.filter((e) => e.type === type).map((e) => e.data);
const prices = (game: Game): string => list(Object.fromEntries(TRADED.map((good) => [good, trd(game).prices[good]])));

/** Что держава сделала, купила и продала. Покупки у других держав — с именем продавца. */
function powerLine(game: Game, events: readonly GameEvent[], power: string): string {
  const [bought, sold]: [Tally, Tally] = [{}, {}];
  const made = of(events, 'industry/produced').find((d) => d.power === power)?.goods ?? {};
  const among: string[] = [];
  for (const { seller, buyer, good, count } of of(events, 'trade/deal') as Deal[]) {
    if (buyer === power) put(bought, good, count);
    if (seller === power) put(sold, good, count);
    if (buyer === power && SIX.some((p) => p === seller)) among.push(`${list({ [good]: count })} — у ${seller}`);
  }
  const died = of(events, 'industry/fed').find((d) => d.power === power).died;
  return `  ${power}: сделано ${list(made)}; куплено ${list(bought)}${among.length ? ` (${among.join(', ')})` : ''}; продано ${list(sold)}; казна $${shelf(game, power).money}${died ? `; УМЕРЛО ${died}` : ''}`;
}

/** Играет `turns` ходов; события и журнал — по порядку. `seen` получает партию после каждого хода. */
export function playBots(game: Game, turns = TURNS, seen: (game: Game) => void = () => {}): { game: Game; events: GameEvent[]; text: string } {
  const events: GameEvent[] = [];
  const text: string[] = [];
  for (let i = 0; i < turns; i++) {
    const { turn, year } = game.state;
    const header = `Ход ${turn}, ${year} год. Цены: ${prices(game)}`;
    const result = resolveTurn(game, SIX.flatMap((power) => bot(game, power)));
    game = result.game;
    events.push(...result.events);
    text.push(header, ...of(result.events, 'engine/orderRejected').map((d) => `  ОТКЛОНЕНО: ${d.order.power} ${d.order.order} — ${d.reason}`), ...SIX.map((power) => powerLine(game, result.events, power)));
    seen(game);
  }
  return { game, events, text: text.join('\n') };
}

/** Итог партии: деньги, товар на складе по нынешним ценам, выручка, расход и всё сделанное. */
export function summary(game: Game, events: readonly GameEvent[]): string {
  const deals = of(events, 'trade/deal') as Deal[];
  const total = (rows: readonly Deal[]): number => rows.reduce((sum, d) => sum + d.count * d.price, 0);
  const rows = SIX.map((power) => {
    const made: Tally = {};
    for (const d of of(events, 'industry/produced')) if (d.power === power) for (const [good, n] of Object.entries(d.goods)) put(made, good, n as number);
    const goods = TRADED.reduce((sum, good) => sum + shelf(game, power)[good] * trd(game).prices[good], 0);
    return { money: shelf(game, power).money, text: `  ${power}: казна $${shelf(game, power).money}, товара на $${goods}; продано на $${total(deals.filter((d) => d.seller === power))}, куплено на $${total(deals.filter((d) => d.buyer === power))}; сделано ${list(made)}` };
  });
  return ['Итог', `  цены: ${prices(game)}`, `  на старте: ${list(Object.fromEntries(TRADED.map((good) => [good, START_PRICE[good]])))}`, ...rows.sort((a, b) => b.money - a.money).map((r) => r.text)].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { game, events, text } = playBots(botGame());
  console.log(`${text}\n\n${summary(game, events)}`);
}
