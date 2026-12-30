// Как бот воюет на мирах @imp/worlds: составы армий в атаках, конница не по делу, цена взятого форта — и новый бот против прежнего.
//   node tournament/battles.ts --worlds 1-24                 настоящая партия (как `real`) одним ботом; --bot previous — прежним
//   node tournament/battles.ts --versus --worlds 1-12        трое новых против троих прежних, четыре раздачи на мир: две и две обратные
//   --turns 150   --save файл   дописывать итог мира и пропускать сыгранные
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { REGIMENTS, type Arm } from '@imp/rules/content';
import { isBroken, type Battle, type Regiment } from '@imp/rules/modules/army';
import { bot, byCountry, previous, type Bot } from '../src/index.ts';
import { DEALS } from './deal.ts';
import { realGame, worldOf } from './fair/game.ts';
import { SIX } from './maps.ts';
import { TURNS, play } from './play.ts';
import { table } from './report.ts';

const KEYS = ['attacks', 'won', 'screenGuns', 'mixed', 'horseOnly', 'horse', 'horseBad', 'horseWall', 'screened', 'gunsBare', 'fortAttacks', 'forts', 'fortBroken', 'horseAtWall', 'broken', 'sent'] as const;
type Key = (typeof KEYS)[number];
type Tally = Record<Key, number>;
const empty = (): Tally => Object.fromEntries(KEYS.map((k) => [k, 0])) as Tally;

interface Line {
  readonly world: number;
  readonly deal: number;
  /** Победитель — новый, прежний или никто. */
  readonly winner: 'new' | 'old' | null;
  readonly turns: number;
  readonly fresh: Tally;
  readonly old: Tally;
}

const FOOT: readonly Arm[] = ['lightInfantry', 'lineInfantry', 'heavyInfantry'];
const armOf = (r: Regiment): Arm => REGIMENTS[r.kind].arm;
const isHorse = (r: Regiment): boolean => armOf(r).endsWith('Cavalry');
const isGun = (r: Regiment): boolean => armOf(r).endsWith('Artillery');
const isFoot = (r: Regiment): boolean => FOOT.includes(armOf(r));

/** Один бой глазами атакующей державы. */
function count(tally: Tally, data: Battle, before: Game): void {
  const all = (before.state.modules as unknown as { army: { regiments: Regiment[] } }).army.regiments;
  const fought = data.losses.flatMap((l) => all.filter((r) => r.id === l.regiment));
  const army = fought.filter((r) => r.owner === data.attacker);
  const foes = fought.filter((r) => r.owner !== data.attacker);
  if (!army.length || data.withdrew === 'attacker') return;
  const broken = army.filter((r) => isBroken({ losses: data.losses.find((l) => l.regiment === r.id)!.to, points: r.points })).length;
  const horse = army.filter(isHorse).length;
  const wall = data.fort.from > 0;
  tally.attacks++;
  tally.sent += army.length;
  tally.broken += broken;
  if (data.won) tally.won++;
  if (army.some(isFoot) && army.some(isGun)) tally.screenGuns++;
  if (new Set(army.map((r) => (isFoot(r) ? 'foot' : isHorse(r) ? 'horse' : isGun(r) ? 'gun' : 'bow'))).size > 1) tally.mixed++;
  if (horse === army.length) tally.horseOnly++;
  tally.horse += horse;
  // Конница не по делу: в поле — лес, горы, болото или пики; под стену — отдельно: за пролом она входит.
  if (!wall && (data.ground === 'forest' || data.ground === 'mountains' || data.ground === 'swamp' || (foes.length > 0 && 2 * foes.filter((r) => armOf(r) === 'lineInfantry').length >= foes.length))) tally.horseBad += horse;
  if (wall) tally.horseWall += horse;
  if (army.some((r) => armOf(r) === 'lineInfantry') && army.some((r) => isGun(r) || armOf(r) === 'heavyInfantry' || armOf(r) === 'archers')) tally.screened++;
  if (army.some(isGun) && !army.some((r) => isFoot(r) || isHorse(r))) tally.gunsBare++;
  if (wall) {
    tally.fortAttacks++;
    if (horse === army.length) tally.horseAtWall++;
    if (data.won) {
      tally.forts++;
      tally.fortBroken += broken;
    }
  }
}

function game(world: number, deal: number, mine: readonly PowerId[], fresh: Bot, old: Bot, turns: number): Line {
  const characters = byCountry(SIX);
  const tallies = { fresh: empty(), old: empty() };
  const watch = (events: readonly GameEvent[], before: Game): void => {
    for (const e of events) if (e.type === 'army/battle' && (SIX as readonly string[]).includes((e.data as Battle).attacker)) count(mine.includes((e.data as Battle).attacker) ? tallies.fresh : tallies.old, e.data as Battle, before);
  };
  const { winner, turns: last } = play(realGame(worldOf('real', world)!), (power) => (g, p) => (mine.includes(power) ? fresh : old)(g, p, characters[power]), turns, watch);
  return { world, deal, winner: winner === null ? null : mine.includes(winner) ? 'new' : 'old', turns: last, ...tallies };
}

const { values } = parseArgs({ options: { worlds: { type: 'string', default: '1-24' }, turns: { type: 'string', default: String(TURNS) }, bot: { type: 'string', default: 'bot' }, versus: { type: 'boolean' }, save: { type: 'string' } } });
const [from, to = from] = values.worlds!.split('-').map(Number) as [number, number?];
const read = (): Line[] => (values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Line) : []);
const lines = read();
const one = values.bot === 'previous' ? previous : bot;
for (let world = from; world <= to!; world++) {
  if (!worldOf('real', world)) continue;
  // Раздача и обратная ей — двадцатая минус номер: место и страна не помогают никому.
  const deals = values.versus ? [world % 10, 19 - (world % 10), (world * 3 + 5) % 10, 19 - ((world * 3 + 5) % 10)] : [-1];
  for (const deal of deals) {
    if (lines.some((l) => l.world === world && l.deal === deal)) continue;
    const line = game(world, deal, deal < 0 ? SIX : DEALS[deal]!, values.versus ? bot : one, values.versus ? previous : one, Number(values.turns));
    lines.push(line);
    if (values.save) appendFileSync(values.save, `${JSON.stringify(line)}\n`);
  }
}

const all = values.save ? read() : lines;
const total = (side: 'fresh' | 'old'): Tally => all.reduce((sum, l) => Object.fromEntries(KEYS.map((k) => [k, sum[k] + (l[side][k] ?? 0)])) as Tally, empty());
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}%` : '—');
const per = (a: number, b: number): string => (b ? (a / b).toFixed(2).replace('.', ',') : '—');
const column = (t: Tally): string[] => [
  String(t.attacks), pct(t.won, t.attacks), pct(t.screenGuns, t.attacks), pct(t.mixed, t.attacks), pct(t.screened, t.attacks), pct(t.horseOnly, t.attacks), String(t.horse), pct(t.horseBad, t.horse), pct(t.horseWall, t.horse), String(t.gunsBare),
  String(t.fortAttacks), pct(t.forts, t.fortAttacks), per(t.fortBroken, t.forts), String(t.horseAtWall), per(t.broken, t.attacks), per(t.sent, t.attacks),
];
const NAMES = ['Атак', 'Удачных', 'Пехота с пушками', 'Смешанных (два рода и больше)', 'Линейная пехота и за ней стрелки или пушки', 'Одна конница', 'Конных полков в атаках', 'из них в лес, горы, болото и на пики в поле (пик не меньше половины)', 'из них под стену форта', 'Атак пушками без заслона',
  'Атак на форт', 'Форт взят', 'Разбито своих на взятый форт', 'Одна конница на стену, атак', 'Разбито своих на атаку', 'Полков в атаке'];
const sides = values.versus ? [['новый', total('fresh')], ['прежний', total('old')]] as const : [[values.bot!, total('fresh')]] as const;
const wins = (who: 'new' | 'old' | null): number => all.filter((l) => l.winner === who).length;
const ended = all.filter((l) => l.winner).map((l) => l.turns).sort((a, b) => a - b);
console.log(values.versus ? `Партий ${all.length}: новый ${wins('new')}, прежний ${wins('old')}, без победы ${wins(null)}` : `Партий ${all.length}, с победой ${ended.length}, ход победы, медиана ${ended[Math.floor((ended.length - 1) / 2)] ?? '—'}`);
console.log(table(['', ...sides.map(([name]) => name)], NAMES.map((name, i) => `| ${[name, ...sides.map(([, t]) => column(t)[i])].join(' | ')} |`)));
