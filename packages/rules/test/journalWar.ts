// Партия части 7в: шесть ботов-воинов на карте с сухими границами, 150 ходов. Журнал текстом: npm run journal:war.
import { pathToFileURL } from 'node:url';
import type { ProvinceId } from '../src/board/index.ts';
import { resolveTurn, type Game, type GameEvent, type Order } from '../src/index.ts';
import { isBroken, type Battle, type Captured, type Died, type Enlisted, type Regiment } from '../src/modules/army/api.ts';
import { playing } from '../src/modules/politics/api.ts';
import { links } from '../src/modules/transport/api.ts';
import { border } from './border.ts';
import { arm, civ, pol, shelf, tec } from './helpers.ts';
import { said } from './lands.ts';
import { foodIncome, workersOf } from './steward.ts';
import { warrior } from './warrior.ts';

export const TURNS = 150;
export const SEEDS = [1, 2, 7] as const;
/** На каких ходах журнал показывает, кто чем владеет. */
const MARKS = [25, 50, 75, 100, 125, 150];

export const alive = (game: Game): string[] => playing(game.board, game.state.settings, pol(game));

/** Сколько клеток области связано по суше со столицей её нынешнего владельца. */
export function linked(game: Game, province: ProvinceId): number {
  const owner = pol(game).owners[province];
  if (!owner || !alive(game).includes(owner)) return 0;
  return [...links(game.board, pol(game), civ(game), tec(game), owner)].filter(([cell, { land }]) => land > 0 && game.board.cells[cell]!.province === province).length;
}

/** Захваченная область перестала возить: у прежнего владельца была связь по суше, у нового её нет; `back` — на каком ходу и у кого восстановлена. */
interface Cut {
  readonly province: ProvinceId;
  readonly turn: number;
  readonly from: string;
  back?: { readonly turn: number; readonly power: string };
}

export interface War {
  readonly game: Game;
  /** Партия после каждого хода: `games[n]` — после хода n + 1. */
  readonly games: readonly Game[];
  readonly turns: (readonly GameEvent[])[];
  readonly cuts: readonly Cut[];
  readonly text: string;
}

/** `army` — полки перед ходом: по их медалям видно, кто разбит. */
function battleLine({ province, attacker, defender, won, rounds, losses, fort }: Battle, army: readonly Regiment[]): string {
  const side = (ours: boolean): string => {
    const here = losses.filter((l) => l.regiment.startsWith(`${attacker}-`) === ours);
    return `${here.length} (разбито ${here.filter((l) => isBroken({ losses: l.to, points: army.find((r) => r.id === l.regiment)!.points })).length})`;
  };
  return `бой за ${province}: ${attacker} ${side(true)} против ${defender ?? 'ничьей'} ${side(false)}, форт ${fort.from}→${fort.to}, раундов ${rounds} — ${won ? 'ВЗЯТА' : 'отбита'}`;
}

function lines(events: readonly GameEvent[], army: readonly Regiment[]): string[] {
  const hungry = (said(events, 'army/died') as Died[]).filter((d) => d.reason === 'голод').map((d) => d.regiment);
  const starved = said(events, 'industry/fed').filter((d) => d.died).map((d) => `${d.power} ${d.died}`);
  return [
    ...said(events, 'diplomacy/war').map((d) => `ВОЙНА: ${d.power} — ${d.to}`),
    ...said(events, 'diplomacy/peace').map((d) => `мир: ${d.power} — ${d.to}`),
    ...said(events, 'politics/won').map((d) => `ПОБЕДА: ${d.power}, областей ${d.provinces} из нужных ${d.needed}`),
    ...(said(events, 'army/battle') as Battle[]).map((b) => battleLine(b, army)),
    ...said(events, 'politics/fallen').map((d) => `ПАЛА ${d.country}: столицу взяла ${d.power}, ничьи области: ${d.provinces.join(', ') || 'нет'}`),
    ...said(events, 'stock/plundered').map((d) => `добыча: ${d.power} у ${d.from} $${d.money}`),
    ...(hungry.length ? [`от голода погибли полки: ${hungry.join(', ')}`] : []),
    ...(starved.length ? [`от голода умерли рабочие: ${starved.join(', ')}`] : []),
    ...said(events, 'engine/orderRejected').map((d) => `ОТКЛОНЕНО: ${d.order.power} ${d.order.order} — ${d.reason}`),
  ];
}

const mark = (game: Game): string[] =>
  alive(game).map((power) => {
    const own = Object.values(pol(game).owners).filter((o) => o === power).length;
    const { money, grain, meat, fish } = shelf(game, power);
    return `    ${power}: областей ${own}, полков ${arm(game).filter((r) => r.owner === power).length}, рабочих ${workersOf(game, power)}, еды за ход ${foodIncome(game, power)}, еды на складе ${grain + meat + fish}, казна $${money}`;
  });

/** `pass` — что делать с партией после каждого хода; `bot` — кто играет; `more` — строки журнала сверх военных. */
export function playWar(game: Game, pass: (game: Game) => Game = (g) => g, turns = TURNS, bot = (game: Game, power: string): Order[] => warrior(game, power), more: (events: readonly GameEvent[], before: Game) => string[] = () => []): War {
  const all: (readonly GameEvent[])[] = [];
  const games: Game[] = [];
  const cuts: Cut[] = [];
  const text: string[] = [];
  for (let i = 0; i < turns; i++) {
    const { turn, year } = game.state;
    const before = game;
    const result = resolveTurn(game, alive(game).flatMap((power) => bot(before, power)));
    game = pass(result.game);
    games.push(game);
    all.push(result.events);
    const told = [...more(result.events, before), ...lines(result.events, arm(before))];
    for (const { province, from } of said(result.events, 'politics/captured') as Captured[])
      if (from && linked(before, province) && !linked(game, province) && !cuts.some((c) => c.province === province && !c.back)) {
        cuts.push({ province, turn, from });
        told.push(`связь порвана: область ${province}, у ${from} было клеток ${linked(before, province)}`);
      }
    for (const cut of cuts.filter((c) => !c.back)) {
      const cells = linked(game, cut.province);
      if (!cells) continue;
      cut.back = { turn, power: pol(game).owners[cut.province]! };
      told.push(`связь восстановлена: область ${cut.province} у ${cut.back.power}, клеток ${cells}`);
    }
    if (told.length) text.push(`  ход ${turn}, ${year}: ${told.join('; ')}`);
    if (MARKS.includes(turn)) text.push(`  — после хода ${turn}:`, ...mark(game));
  }
  return { game, games, turns: all, cuts, text: text.join('\n') };
}

/** Взятые форты, под которыми у атакующего была артиллерия — кулеврина или конная. Полк зовётся по виду, с которым нанят; на этой карте новее конной ничего не открывают. */
export const gunned = (events: readonly GameEvent[]): Battle[] =>
  (said(events, 'army/battle') as Battle[]).filter((b) => b.won && b.fort.from > 0 && b.losses.some((l) => /^(culverin|horseArtillery)-/.test(l.regiment.slice(b.attacker.length + 1))));

/** Числа партии для раздела «Как сделано». */
export function tally({ turns, cuts, game }: War): string {
  const events = turns.flat();
  const battles = said(events, 'army/battle') as Battle[];
  const turnOf = (type: string): number[] => turns.flatMap((list, i) => said(list, type).map(() => i + 1));
  const falls = said(events, 'politics/fallen').map((d, i) => `${d.country} от ${d.power} на ${turnOf('politics/fallen')[i]}-м`);
  const back = cuts.filter((c) => c.back);
  const won = said(events, 'politics/won')[0];
  const hungry = (said(events, 'army/died') as Died[]).filter((d) => d.reason === 'голод').length;
  const kinds: Record<string, number> = {};
  for (const { kind } of said(events, 'army/enlisted') as Enlisted[]) kinds[kind] = (kinds[kind] ?? 0) + 1;
  return [
    `  войн ${said(events, 'diplomacy/war').length}, первая на ${turnOf('diplomacy/war')[0]}-м ходу; боёв ${battles.length}, взято областей ${battles.filter((b) => b.won).length}, отбито атак ${battles.filter((b) => !b.won).length}, из боёв без защитников-полков ${battles.filter((b) => !b.losses.some((l) => !l.regiment.startsWith(`${b.attacker}-`))).length}`,
    `  связь порвана ${cuts.length} раз, восстановлена ${back.length}: у прежнего владельца ${back.filter((c) => c.back!.power === c.from).length}, у нового ${back.filter((c) => c.back!.power !== c.from).length}`,
    `  пали: ${falls.join('; ') || 'никто'}`,
    `  победа: ${won ? `${won.power} на ${turnOf('politics/won')[0]}-м ходу` : 'нет'}; нанято полков ${said(events, 'army/enlisted').length}, от голода погибло ${hungry}`,
    `  нанято по видам: ${Object.entries(kinds).map(([kind, n]) => `${kind} ${n}`).join(', ')}; улучшено ${said(events, 'army/upgraded').length}, медалей ${said(events, 'army/medal').length}, фортов взято с конной артиллерией ${gunned(events).length}`,
    `  играют: ${alive(game).map((p) => `${p} ${Object.values(pol(game).owners).filter((o) => o === p).length}`).join(', ')}; ничьих областей ${game.board.provinces.size - Object.keys(pol(game).owners).length}`,
  ].join('\n');
}

/** Журнал партий 1, 2 и 3 текстом: его печатает `npm run journal:war` и сверяет приёмка. */
export const warJournal = (wars: readonly War[]): string => wars.map((war, i) => `Партия ${SEEDS[i]}\n${war.text}\n  Итог\n${tally(war)}\n`).join('\n');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(warJournal(SEEDS.map((seed) => playWar(border(seed)))));
