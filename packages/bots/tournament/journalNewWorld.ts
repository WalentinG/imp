// Журнал части 9д: три партии колонизаторов против воинов текстом. npm run journal:newworld; с ключом --update записывает хеш журнала для приёмки.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { POLITICS, playing, provincesHeld, type Annexed, type Colonized, type Fallen, type PoliticsState } from '@imp/rules/modules/politics';
import type { Bought } from '@imp/rules/modules/civilians';
import type { Declared } from '@imp/rules/modules/diplomacy';
import type { Riches } from '@imp/rules/modules/transport';
import { taken } from '../../rules/test/journalSea.ts';
import { SIX } from './maps.ts';
import { colonists, duel, raids, seedOf, type Duel } from './newWorld.ts';

/** Раз в столько ходов — строка о державах. */
const CENSUS = 25;
/** В четвёртой партии побеждает воин, в третьей — колонизатор с пятью колониями, в двадцать четвёртой колония есть, а победителя нет (до «Боя 2» — 4, 13 и 12, до Ч29 — 4, 3 и 21). Племён с моря здесь не берут: на карте у них только столица и твердыня (Й15). */
export const SHOWN = [4, 3, 24] as const;

const said = <T,>(events: readonly GameEvent[], type: string): T[] => events.filter((e) => e.type === type).map((e) => e.data as T);

/** Что случилось за ход: войны, присоединения, захваты, колонии и земля. */
const lines = (events: readonly GameEvent[], before: Game): string[] => [
  ...said<Declared>(events, 'diplomacy/war').map((d) => `война: ${d.power} — ${d.to}`),
  ...said<Annexed>(events, 'politics/annexed').map((d) => `${d.minor} присоединилась к ${d.power}`),
  ...said<Colonized>(events, 'politics/colonized').map((d) => `КОЛОНИЯ: ${d.tribe} у ${d.power}`),
  ...said<Bought>(events, 'civilians/bought').map((d) => `${d.power} купила клетку ${before.board.cells[d.cell]!.x},${before.board.cells[d.cell]!.y} за $${d.price}`),
  ...raids(events, before).map((c) => `С МОРЯ У ПЛЕМЕНИ ${c.from}: область ${c.province} у ${c.power}`),
  ...taken(events, before).filter((c) => !raids(events, before).includes(c)).map((c) => `с моря: область ${c.province} у ${c.power}`),
  ...said<Fallen>(events, 'politics/fallen').map((d) => `ПАЛА ${d.country}, столица у ${d.power}`),
];

export interface Story {
  readonly text: string;
  readonly duel: Duel;
  readonly end: Game;
}

/** Партия `n` журналом; `pass` — как у `duel`. */
export function story(n: number, pass?: (game: Game) => Game): Story {
  const mine = colonists(n);
  const text = [`Партия ${n} (карта ${seedOf(n)}): колонизаторы ${mine.join(', ')}; воины ${SIX.filter((p) => !mine.includes(p)).join(', ')}`];
  const purse: Record<PowerId, number> = {};
  const census = (game: Game): string => {
    const state = game.state.modules[POLITICS] as PoliticsState;
    return playing(game.board, game.state.settings, state).map((p) => `${p} ${provincesHeld(game.state.settings, state, p)}${purse[p] ? ` ($${purse[p]} богатствами)` : ''}`).join(', ');
  };
  const { played, ...rest } = duel(n, (events, before) => {
    const { turn } = before.state;
    for (const { power, money } of said<Riches>(events, 'transport/riches')) purse[power] = (purse[power] ?? 0) + money;
    const news = lines(events, before);
    if (news.length) text.push(`  ${turn}: ${news.join('; ')}`);
    if (turn % CENSUS === 0) text.push(`  ${turn}, областей Старого Света: ${census(before)}`);
  }, undefined, pass);
  text.push(`  Итог: ${rest.winner ? `победила ${rest.winner} (${rest.won === 'colonist' ? 'колонизатор' : 'воин'}), ход ${rest.turns}` : `за ${rest.turns} ходов никто`}; ${census(played.game)}`);
  text.push(`  Колоний ${rest.colonies}, клеток куплено ${rest.bought}, богатства колонизаторов $${rest.riches}, областей племён взято с моря ${rest.raided}`);
  return { text: text.join('\n'), duel: rest, end: played.game };
}

export const journal = (stories: readonly Story[]): string => stories.map((s) => s.text).join('\n\n');

/** Хеш журнала, с которым сверяется приёмка. */
export const HASH = new URL('../test/journal.sha256', import.meta.url);
export const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const text = journal(SHOWN.map((n) => story(n)));
  if (process.argv.includes('--update')) writeFileSync(HASH, `${sha(text)}\n`);
  else console.log(text);
}
