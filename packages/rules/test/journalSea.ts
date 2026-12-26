// Партия части 8г: шесть воинов с флотом на островах, 150 ходов. Журнал текстом: npm run journal:sea.
import { pathToFileURL } from 'node:url';
import type { Game, GameEvent } from '../src/index.ts';
import { GOODS, type Bundle } from '../src/content/index.ts';
import { borders } from '../src/board/index.ts';
import type { Battle as LandBattle, Captured, Died } from '../src/modules/army/api.ts';
import type { Battle, Built, Caught, Landing, Lost } from '../src/modules/navy/api.ts';
import { admiral } from './admiral.ts';
import { arm } from './helpers.ts';
import { islands } from './islands.ts';
import { TURNS, playWar, tally, type War } from './journalWar.ts';
import { said } from './lands.ts';

/** Номера партий; до 26.12.2026 (Г2: свои отряды стоят вместе) — 2, 3 и 4, до У30 (22.12.2026) — 1, 2 и 3: перехват и бой бывают не в каждой. */
export const SEEDS = [2, 4, 5] as const;

const total = (goods: Bundle): number => GOODS.reduce((sum, good) => sum + (goods[good] ?? 0), 0);
const count = <T,>(list: readonly T[], test: (x: T) => boolean): number => list.filter(test).length;

/** Области, взятые с моря: в бою был полк, которому по суше туда не дойти. */
export function taken(events: readonly GameEvent[], before: Game): Captured[] {
  const home = new Map(arm(before).map((r) => [r.id, r.province]));
  const bySea = (said(events, 'army/battle') as LandBattle[]).filter((b) => b.won && b.losses.some((l) => l.regiment.startsWith(`${b.attacker}-`) && !borders(before.board, home.get(l.regiment)!, b.province)));
  return (said(events, 'army/captured') as Captured[]).filter((c) => bySea.some((b) => b.attacker === c.power && b.province === c.province));
}
const drowned = (events: readonly GameEvent[]): Died[] => (said(events, 'army/died') as Died[]).filter((d) => d.reason === 'утонул');
const failed = (events: readonly GameEvent[]): Landing[] => (said(events, 'navy/landing') as Landing[]).filter((l) => !l.landed);

const lines = (events: readonly GameEvent[], before: Game): string[] => [
  ...(said(events, 'navy/built') as Built[]).map((d) => `корабль: ${d.ship}`),
  ...(said(events, 'navy/battle') as Battle[]).map((b) => {
    const side = (owner: string): string => `${owner} ${count(b.ships, (s) => s.owner === owner)} (потоплено ${count(b.ships, (s) => s.owner === owner && s.after >= 100)})`;
    return `МОРСКОЙ БОЙ в зоне ${b.zone}: ${side(b.seeker)} против ${side(b.found)}, раундов ${b.rounds} — победа ${b.winner}`;
  }),
  ...said(events, 'navy/evaded').map((d) => `уклонились в зоне ${d.zone}: ${d.evader} от ${d.seeker}`),
  ...(said(events, 'navy/caught') as Caught[]).map((c) => `перехват: ${c.hunter} у ${c.power} ${total(c.goods)}, добыча ${total(c.prize)}`),
  ...taken(events, before).map((c) => `ВЗЯТА С МОРЯ ${c.province}: ${c.power}`),
  ...failed(events).map((l) => `высадка сорвана: ${l.power} в ${l.province}`),
  ...drowned(events).map((d) => `утонул ${d.regiment}`),
  ...(said(events, 'navy/lost') as Lost[]).filter((l) => l.reason === 'голод').map((l) => `от голода погиб ${l.ship}`),
];

export const playSea = (seed: number, pass?: (game: Game) => Game): War => playWar(islands(seed), pass, TURNS, admiral, lines);

/** Числа флота для раздела «Как сделано». */
export function fleetTally({ turns, games }: War): string {
  const events = turns.flat();
  const battles = said(events, 'navy/battle') as Battle[];
  const caught = said(events, 'navy/caught') as Caught[];
  const lost = said(events, 'navy/lost') as Lost[];
  const kinds: Record<string, number> = {};
  for (const { kind } of said(events, 'navy/built') as Built[]) kinds[kind] = (kinds[kind] ?? 0) + 1;
  const landed = turns.flatMap((list, i) => (i ? taken(list, games[i - 1]!) : []));
  return [
    `  построено: ${Object.entries(kinds).map(([kind, n]) => `${kind} ${n}`).join(', ') || 'ничего'}; погибло в бою ${count(lost, (l) => l.reason === 'бой')}, от голода ${count(lost, (l) => l.reason === 'голод')}`,
    `  морских боёв ${battles.length}, уклонений ${said(events, 'navy/evaded').length}, медалей ${said(events, 'navy/medal').length}`,
    `  перехватов ${caught.length}: поймано ${caught.reduce((sum, c) => sum + total(c.goods), 0)}, из них добыча ${caught.reduce((sum, c) => sum + total(c.prize), 0)}`,
    `  областей взято с моря ${landed.length}, высадок сорвано ${failed(events).length}, полков утонуло ${drowned(events).length}`,
  ].join('\n');
}

/** Журнал партий текстом: его печатает `npm run journal:sea` и сверяет приёмка. */
export const seaJournal = (wars: readonly War[]): string => wars.map((war, i) => `Партия ${SEEDS[i]}\n${war.text}\n  Итог\n${fleetTally(war)}\n${tally(war)}\n`).join('\n');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(seaJournal(SEEDS.map((seed) => playSea(seed))));
