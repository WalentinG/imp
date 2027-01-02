// Мерка «флот и союзник»: душат ли боты морем и помогают ли союзникам делом. Настоящие партии миров @imp/worlds, шесть ботов с планами партии.
//   node tournament/strangle.ts --worlds 1-16                 из packages/bots; --turns 120, --bot previous — прежним ботом
//   node tournament/strangle.ts --worlds 1-16 --harm          вред блокады: из каждого её начала партия идёт ещё 15 ходов дважды — с боевыми кораблями и без них
import { parseArgs } from 'node:util';
import type { Game, PowerId } from '@imp/rules';
import { atWar } from '@imp/rules/modules/diplomacy';
import { bot, planned, previous, type Bot } from '../src/index.ts';
import { dip, homeOf, isMerchant, nav, neighboursOf, pol, powersOf, regimentsOf, shipsOf, workersOf } from '../src/bot/parts.ts';
import { realGame, worldOf } from './fair/game.ts';
import { play } from './play.ts';
import { table } from './report.ts';

const { values } = parseArgs({ options: { worlds: { type: 'string', default: '1-16' }, turns: { type: 'string', default: '120' }, bot: { type: 'string', default: 'bot' }, harm: { type: 'boolean', default: false } } });
const [from, to = from] = values.worlds!.split('-').map(Number) as [number, number?];
const player: Bot = values.bot === 'previous' ? previous : bot;

/** Держава запирает столицу другой. */
const shuts = (game: Game, power: PowerId, foe: PowerId): boolean => shipsOf(game, power).some((s) => s.mission?.kind === 'blockade' && s.mission.port === pol(game).capitals[foe]);
/** Боевые корабли у столицы другой. Купцы после десанта тоже ждут у неё с тем же заданием, но это не блокада: без боевых в прогоне `--harm` они остались бы на месте. */
const pack = (game: Game, power: PowerId, foe: PowerId): number => shipsOf(game, power).filter((s) => !isMerchant(s) && s.mission?.kind === 'blockade' && s.mission.port === pol(game).capitals[foe]).length;
const armed = (game: Game, power: PowerId): number => shipsOf(game, power).filter((s) => !isMerchant(s)).length;
/** «Войско у границы»: три полка в своей области рядом с землёй врага, но не в столице. */
const GUARD = 3;
const looms = (game: Game, power: PowerId, foe: PowerId): boolean =>
  [...game.board.provinces.keys()].some((p) => p !== homeOf(game, power) && regimentsOf(game, power).filter((r) => r.province === p).length >= GUARD && neighboursOf(game.board, p).some((n) => pol(game).owners[n] === foe));

interface War { power: PowerId; to: PowerId; why: string; since: number; turns: number; struck: boolean; near: boolean }
/** К этому ходу смотрят, у кого на войне есть боевые корабли. */
const MARK = 80;
/** За меньшее число ходов до врага не дойти и не доплыть. */
const BRIEF = 3;

const wars: War[] = [];
const fleets = new Map<PowerId, { war: number; armed: number }>();
const caught = { goods: 0, turns: 0, starts: 0, ships: 0 };
const SPAN = 15;
const LAPSE = 12;
const FIELDS = ['поймано груза', 'потоплено судов', 'купцов', 'полков', 'рабочих'] as const;
const harm: { with: number[]; without: number[] }[] = [];

for (let n = from; n <= to!; n++) {
  const world = worldOf('real', n);
  if (!world) continue;
  const start = realGame(world);
  const cast = planned(powersOf(start), n);
  const each = (power: PowerId): Bot => (g, p) => player(g, p, cast[power]);
  const open = new Set<War>();
  const starts: [Game, PowerId, PowerId][] = [];
  /** Кто кого запирал ход назад. */
  let held = new Set<string>();
  play(start, each, Number(values.turns), (events, before) => {
    const { turn } = before.state;
    const alive = powersOf(before);
    const { owners } = pol(before);
    for (const w of open) {
      if (!alive.includes(w.power) || !alive.includes(w.to) || !atWar(dip(before), w.power, w.to)) { open.delete(w); continue; }
      w.turns++;
      w.near ||= looms(before, w.power, w.to);
      const shut = shuts(before, w.power, w.to);
      w.struck ||= shut || events.some(({ type, data }) => {
        const d = data as { attacker?: string; defender?: string | null; province: number; power?: string };
        return (type === 'army/battle' && d.attacker === w.power && (d.defender ?? owners[d.province]) === w.to) || (type === 'navy/landing' && d.power === w.power && owners[d.province] === w.to);
      });
    }
    for (const { type, data } of events) {
      const d = data as { power: PowerId; to: PowerId; reason: string; goods: Record<string, number> };
      if (type === 'navy/caught') caught.goods += Object.values(d.goods).reduce((a, b) => a + b, 0);
      if (type !== 'diplomacy/war' || !alive.includes(d.to)) continue;
      const war: War = { power: d.power, to: d.to, why: d.reason, since: turn, turns: 0, struck: false, near: false };
      wars.push(war);
      open.add(war);
    }
    for (const p of alive) {
      const foes = alive.filter((q) => q !== p && atWar(dip(before), p, q));
      for (const q of foes.filter((f) => pack(before, p, f))) {
        caught.turns++;
        caught.starts += Number(!held.has(`${p}>${q}`));
        caught.ships += pack(before, p, q);
      }
      if (turn === MARK && foes.length) {
        const seen = fleets.get(p) ?? { war: 0, armed: 0 };
        fleets.set(p, { war: seen.war + 1, armed: seen.armed + Number(armed(before, p) > 0) });
      }
      // Начала блокад — не чаще раза в `LAPSE` ходов на партию: иначе отрезки перекрывают друг друга.
      const shut = foes.find((q) => pack(before, p, q) && !starts.some(([, a, b]) => a === p && b === q));
      if (values.harm && shut && turn - (starts.at(-1)?.[0].state.turn ?? 0) >= LAPSE) starts.push([before, p, shut]);
    }
    held = new Set(alive.flatMap((p) => alive.filter((q) => pack(before, p, q)).map((q) => `${p}>${q}`)));
  });
  for (const [game, hunter, prey] of starts) {
    const run = (begin: Game): number[] => {
      const lost = [0, 0];
      const end = play(begin, each, SPAN, (events) => {
        for (const { type, data } of events) {
          const d = data as { hunter?: string; power: string; goods: Record<string, number> };
          if (type === 'navy/caught' && d.hunter === hunter && d.power === prey) lost[0]! += Object.values(d.goods).reduce((a, b) => a + b, 0);
          if (type === 'navy/lost' && d.power === prey) lost[1]!++;
        }
      }).game;
      return powersOf(end).includes(prey) ? [...lost, shipsOf(end, prey).filter(isMerchant).length, regimentsOf(end, prey).length, workersOf(end, prey)] : [...lost, 0, 0, 0];
    };
    const bare: Game = { ...game, state: { ...game.state, modules: { ...game.state.modules, navy: { ...nav(game), ships: nav(game).ships.filter((s) => s.owner !== hunter || isMerchant(s)) } } } };
    harm.push({ with: run(game), without: run(bare) });
  }
}

const pct = (a: number, b: number): string => (b ? `${a} из ${b} (${Math.round((100 * a) / b)}%)` : '—');
const row = (...cells: string[]): string => `| ${cells.join(' | ')} |`;
const NAMES = { call: 'по вызову', alliance: 'вслед за союзником', own: 'свои' } as const;
console.log(table(['Войны', 'Без атаки, высадки и блокады', 'И без войска у границы', `То же, длиннее ${BRIEF - 1} ходов`, 'Ходов таких войн'], Object.entries(NAMES).map(([why, name]) => {
  const all = wars.filter((w) => w.why === why);
  const idle = all.filter((w) => !w.struck);
  const long = all.filter((w) => w.struck || w.turns >= BRIEF);
  return row(name, pct(idle.length, all.length), pct(idle.filter((w) => !w.near).length, all.length), pct(long.filter((w) => !w.struck && !w.near).length, long.length), String(idle.reduce((sum, w) => sum + w.turns, 0)));
})));
console.log(table([`Держава на войне к ${MARK}-му ходу`, 'С боевыми кораблями'], [...fleets].map(([p, { war, armed }]) => row(p, pct(armed, war)))));
console.log(`Блокад, держава × ход: ${caught.turns}; поймано груза: ${caught.goods}; блокад: ${caught.starts}, ходов в одной: ${(caught.turns / caught.starts).toFixed(1)}, кораблей у порта: ${(caught.ships / caught.turns).toFixed(1)}`);
if (harm.length) {
  const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
  console.log(table([`Жертва через ${SPAN} ходов (${harm.length} блокад)`, 'С блокадой', 'Без неё', 'Разница'], FIELDS.map((name, i) => {
    const gap = harm.map((h) => h.with[i]! - h.without[i]!);
    const error = Math.sqrt(mean(gap.map((x) => (x - mean(gap)) ** 2)) / gap.length);
    return row(name, mean(harm.map((h) => h.with[i]!)).toFixed(1), mean(harm.map((h) => h.without[i]!)).toFixed(1), `${mean(gap).toFixed(1)} ± ${error.toFixed(1)}`);
  })));
}
