// Партия части 7ж: три воина с союзниками и три дипломата-заступника, 150 ходов. Журнал текстом: npm run journal:treaties.
import { pathToFileURL } from 'node:url';
import type { Game, GameEvent, Order } from '../src/index.ts';
import type { AllianceEnded, Call, Declared } from '../src/modules/diplomacy/api.ts';
import { TURNS, playWar, tally, type War } from './journalWar.ts';
import { dip, said } from './lands.ts';
import { neighbours } from './neighbours.ts';
import { SIX } from './six.ts';
import { ally, defender } from './sworn.ts';

/** Номера партий; до 26.12.2026 (Г2: свои отряды стоят вместе) — 2, 3 и 11, до У30 (22.12.2026) — 1, 2 и 3: присоединение и заступничество бывают не в каждой. */
export const SEEDS = [2, 3, 13] as const;

/** Каждая вторая держава — заступник, остальные — воины. */
export const DEFENDERS: readonly string[] = SIX.filter((_, i) => i % 2 === 1);
const mind = (game: Game, power: string): Order[] => (DEFENDERS.includes(power) ? defender : ally)(game, power);

const ENDS: Readonly<Record<AllianceEnded['reason'], string>> = { leave: 'выход', refusal: 'не пришёл на вызов', war: 'война союзнику', peace: 'отдельный мир' };

const treaties = (events: readonly GameEvent[], before: Game): string[] => {
  const wars = (reason: Declared['reason']): Declared[] => (said(events, 'diplomacy/war') as Declared[]).filter((w) => w.reason === reason);
  return [
    ...said(events, 'diplomacy/allied').map((d) => `СОЮЗ: ${d.a} и ${d.b}`),
    ...(said(events, 'diplomacy/allianceEnded') as AllianceEnded[]).map((d) => `союз кончился: ${d.power} и ${d.with} — ${ENDS[d.reason]}`),
    ...(said(events, 'diplomacy/called') as Call[]).map((d) => `вызов: ${d.ally}, на ${d.victim} напала ${d.attacker}`),
    ...wars('call').map((w) => `ОТВЕТ НА ВЫЗОВ: ${w.power} против ${w.to}`),
    ...said(events, 'diplomacy/pleaded').map((d) => `просит защиты: ${d.minor} от ${d.attacker}`),
    ...said(events, 'diplomacy/joined').map((d) => `${dip(before).pleas.some(([minor]) => minor === d.minor) ? 'ЗАСТУПИЛАСЬ' : 'ПРИСОЕДИНИЛА'}: ${d.power}, ${d.minor} в империи`),
    ...said(events, 'diplomacy/breach').map((d) => `СЛОВО НАРУШЕНО: ${d.power} (${d.reason})`),
    ...said(events, 'diplomacy/orderDropped').map((d) => `отпало: ${d.order.power} ${d.order.order} — ${d.reason}`),
  ];
};

export const playTreaties = (seed: number, pass?: (game: Game) => Game): War => playWar(neighbours(seed), pass, TURNS, mind, treaties);

/** Числа договоров для раздела «Как сделано». */
export function pacts({ turns }: War): string {
  const events = turns.flat();
  const count = (type: string): number => said(events, `diplomacy/${type}`).length;
  const wars = said(events, 'diplomacy/war') as Declared[];
  const because = (reason: Declared['reason']): number => wars.filter((w) => w.reason === reason).length;
  // Просьба прошлого хода отличает заступничество (Ы25) от приглашения (А10).
  const defended = turns.flatMap((list, i) => said(list, 'diplomacy/joined').filter((j) => i > 0 && said(turns[i - 1]!, 'diplomacy/pleaded').some((p) => p.minor === j.minor))).length;
  const ends = said(events, 'diplomacy/allianceEnded') as AllianceEnded[];
  return [
    `  союзов ${count('allied')}, кончились ${ends.length}${ends.length ? ` (${[...new Set(ends.map((e) => ENDS[e.reason]))].join(', ')})` : ''}; вызовов ${count('called')}, ответов ${because('call')}, слово нарушено ${count('breach')}`,
    `  просьб о защите ${count('pleaded')}, вступились ${defended}; пактов ${count('pact')}, стран присоединено миром ${count('joined') - defended}; войн по своей воле ${because('own')}`,
  ].join('\n');
}

/** Журнал партий текстом: его печатает `npm run journal:treaties` и сверяет приёмка. */
export const treatiesJournal = (wars: readonly War[]): string => wars.map((war, i) => `Партия ${SEEDS[i]}\n${war.text}\n  Итог\n${pacts(war)}\n${tally(war)}\n`).join('\n');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(treatiesJournal(SEEDS.map((seed) => playTreaties(seed))));
