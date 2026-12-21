// Приёмочная партия этапа 3 и её журнал текстом. Печать: npm run journal.
import { pathToFileURL } from 'node:url';
import { resolveTurn, type Game, type GameEvent, type Order } from '../src/index.ts';
import { BUILDER, ENGINEER, cmd, ind, shelf, solo } from './helpers.ts';

const BUILDER2 = 'portugal-builder-2';
const order = (name: string, fields: object): Order => ({ power: 'portugal', order: name, ...fields });

/** Приказы по ходам: лес (4,2) и дорога к нему дают древесину, холмы (4,5) — вторую шерсть. */
export const SCRIPT: Readonly<Record<number, Order[]>> = {
  1: [cmd('move', BUILDER, 4, 2), cmd('road', ENGINEER, 4, 3), order('hire', { kind: 'builder' }), order('recruit', { count: 1 })],
  2: [cmd('improve', BUILDER), cmd('move', BUILDER2, 4, 5)], // инженер уже на (4,3): Г20а
  3: [cmd('road', ENGINEER, 4, 2), cmd('improve', BUILDER2), order('produce', { plan: { clothWool: 1 } })],
  6: [order('produce', { plan: { paper: 1, clothWool: 1 } })],
  10: [order('recruit', { count: 1 })],
  14: [order('hire', { kind: 'explorer' })],
};
export const TURNS = 20;

const GOODS: Readonly<Record<string, string>> = {
  grain: 'зерно', meat: 'мясо', fish: 'рыба', wool: 'шерсть', timber: 'древесина', lumber: 'доски', castIron: 'чугун', paper: 'бумага', cloth: 'ткань', money: '$',
  iron: 'железо', copper: 'медь', tin: 'олово', bronze: 'бронза', steel: 'сталь',
};
export const list = (goods: object): string => Object.entries(goods).filter(([, n]) => n).map(([good, n]) => `${GOODS[good] ?? good} ${n}`).join(', ') || 'ничего';
const at = (game: Game, cell: number): string => `(${game.board.cells[cell]!.x},${game.board.cells[cell]!.y})`;

/** Строка журнала для события; null — служебное. */
function line(game: Game, { type, data }: GameEvent): string | null {
  const d = data as any;
  switch (type) {
    case 'engine/orderRejected': return `ОТКЛОНЕНО: ${d.order.order} — ${d.reason}`;
    case 'civilians/orderDropped': case 'industry/orderDropped': return `ОТПАЛО: ${d.order.order} — ${d.reason}`;
    case 'civilians/hired': return `куплен ${d.unit}, стоит на ${at(game, d.cell)}`;
    case 'civilians/moved': return `${d.unit}: ${at(game, d.from)} → ${at(game, d.to)}`;
    case 'civilians/improved': return `клетка ${at(game, d.cell)} поднята до уровня ${d.level}`;
    case 'civilians/roadBuilt': return `дорога ${at(game, d.from)} — ${at(game, d.to)}`;
    case 'civilians/railBuilt': return `рельсы ${at(game, d.from)} — ${at(game, d.to)}`;
    case 'civilians/townUpgraded': return `город ${at(game, d.cell)} улучшен`;
    case 'technology/learned': return `открыта наука ${d.tech}`;
    case 'industry/cut': return `план урезан: ${d.recipe} ${d.count} из ${d.planned}`;
    case 'industry/produced': return `сделано: ${list(d.goods)}`;
    case 'industry/recruited': return `нанято крестьян: ${d.count}`;
    case 'industry/fed': return `съедено: ${list(d.eaten)}${d.died ? `; УМЕРЛО: ${d.died}` : ''}`;
    case 'stock/received': return null;
    case 'transport/shipped': return `привезено: ${list(Object.fromEntries(Object.keys({ ...d.byLand, ...d.byWater }).map((g) => [g, (d.byLand[g] ?? 0) + (d.byWater[g] ?? 0)])))}`;
    default: return null;
  }
}

/** Холмы (4,5) поднимают до уровня 2: науку об этом держава знает с начала. */
export const scriptGame = (): Game => solo({ technology: { known: ['sheepRanching'] } });

/** Играет ходы с `from` по `to` включительно; события и журнал — по порядку. */
export function playScript(game: Game, from = 1, to = TURNS, script = SCRIPT): { game: Game; events: GameEvent[]; text: string } {
  const events: GameEvent[] = [];
  const text: string[] = [];
  for (let n = from; n <= to; n++) {
    const year = game.state.year;
    const result = resolveTurn(game, script[n] ?? []);
    game = result.game;
    events.push(...result.events);
    const lines = result.events.map((e) => line(game, e)).filter((l) => l !== null);
    text.push(`Ход ${n}, ${year} год`, ...lines.map((l) => `  ${l}`), `  склад: ${list(shelf(game))}; крестьян ${ind(game).workers.portugal!.peasant.total}`);
  }
  return { game, events, text: text.join('\n') };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(playScript(scriptGame()).text);
