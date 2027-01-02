// Мерка «строитель»: на одном месте — бот, который только строит (не нанимает и не воюет), остальные пятеро — как в партии. Скоро ли его накажут.
//   node tournament/builder.ts --worlds 1-4      из packages/bots; шесть партий на мир, по одной на место; --turns 100, --save файл.jsonl — дописывать партии и пропускать сыгранные
//   node tournament/builder.ts --rich 618 --seat spain --friend portugal   сильный строитель с союзником: строка на пять ходов — цель ли он и кто на него идёт
//   node tournament/builder.ts --journal файл.jsonl.gz                     то же по журналу партии человека («Скачать журнал»); --every 1 — каждый ход
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { GameEvent, PowerId } from '@imp/rules';
import { atWar } from '@imp/rules/modules/diplomacy';
import { provincesHeld } from '@imp/rules/modules/politics';
import { bot, planned, type Bot } from '../src/index.ts';
import { dip, islander, nav, pol, powersOf } from '../src/bot/parts.ts';
import { portZone } from '@imp/rules/board';
import { capitalOf } from '@imp/rules/modules/politics';
import { realGame, worldOf } from './fair/game.ts';
import { enriched } from './builder/rich.ts';
import { WATCH, watchLine } from './builder/watch.ts';
import { gameAt, readJournals } from './human/read.ts';
import { play } from './play.ts';
import { median } from './resist/count.ts';

/** Хозяйство и наука как есть, а полков сверх стартовых нет и войны он не объявляет. */
const builder: Bot = (game, power, character) => bot(game, power, character).filter((o) => o.order !== 'enlist' && o.order !== 'war');

const MARKS = [40, 60, 80] as const;
interface Line {
  readonly world: number;
  readonly seat: PowerId;
  readonly isle: boolean;
  /** Ход первой атаки державы на его землю (бой или высадка) и первой блокады столицы. */
  readonly struck: number | null;
  readonly shut: number | null;
  readonly fell: number | null;
  /** К ходам MARKS: сколько держав воюет с ним и на сколько областей Старого Света меньше, чем на старте. */
  readonly foes: readonly number[];
  readonly lost: readonly number[];
}

function trial(number: number, seat: PowerId, turns: number): Line | null {
  const world = worldOf('real', number);
  if (!world) return null;
  const start = realGame(world);
  const cast = planned(powersOf(start), number);
  const had = provincesHeld(start.state.settings, pol(start), seat);
  let struck: number | null = null;
  let shut: number | null = null;
  let fell: number | null = null;
  const [foes, lost]: [number[], number[]] = [[], []];
  play(start, (power) => (g, p) => (power === seat ? builder : bot)(g, p, cast[power]), turns, (events: readonly GameEvent[], before) => {
    const { turn, settings } = before.state;
    const alive = powersOf(before);
    if ((MARKS as readonly number[]).includes(turn)) {
      foes.push(alive.filter((p) => p !== seat && atWar(dip(before), p, seat)).length);
      lost.push(had - provincesHeld(settings, pol(before), seat));
    }
    if (!alive.includes(seat)) { fell ??= turn; return; }
    const hit = events.some(({ type, data }) => { const d = data as { attacker?: string; province?: number }; return type === 'army/battle' && d.attacker !== seat && alive.includes(d.attacker!) && pol(before).owners[d.province!] === seat; });
    if (hit) struck ??= turn;
    const port = capitalOf(pol(before), seat);
    if (portZone(before.board, port) !== null && nav(before).ships.some((s) => s.owner !== seat && s.mission?.kind === 'blockade' && s.mission.port === port)) shut ??= turn;
  });
  return { world: number, seat, isle: islander(start, seat), struck, shut, fell, foes, lost };
}

const { values } = parseArgs({ options: { worlds: { type: 'string', default: '1-4' }, turns: { type: 'string', default: '100' }, save: { type: 'string' }, rich: { type: 'string' }, seat: { type: 'string', default: 'spain' }, friend: { type: 'string', default: 'portugal' }, journal: { type: 'string' }, every: { type: 'string', default: '5' } } });
const every = Number(values.every);
if (values.journal) {
  for (const journal of readJournals(readFileSync(values.journal))) {
    console.log(`${journal.name}: ${journal.me}, мир ${journal.world}\n${WATCH}`);
    for (const turn of journal.turns.filter((t) => t.turn % every === 0)) console.log(watchLine(gameAt(journal, turn), journal.me, journal.world));
  }
  process.exit(0);
}
if (values.rich) {
  const [number, seat] = [Number(values.rich), values.seat!];
  const start = realGame(worldOf('real', number)!);
  const cast = planned(powersOf(start), number);
  console.log(`Мир ${number}, сильный строитель — ${seat}, союзник — ${values.friend}\n${WATCH}`);
  play(start, (power) => (g, p) => (power === seat ? builder : bot)(g, p, cast[power]), Number(values.turns), (events, before) => {
    if (!powersOf(before).includes(seat)) return;
    for (const { type, data } of events) {
      const d = data as { attacker?: string; province?: number; won?: boolean; country?: string; power?: string };
      if (type === 'army/battle' && d.attacker !== seat && pol(before).owners[d.province!] === seat) console.log(`   ${before.state.turn}: удар ${d.attacker} по области ${d.province} — ${d.won ? 'взята' : 'отбит'}`);
      if (type === 'politics/fallen' && d.country === seat) console.log(`   ${before.state.turn}: ${seat} пала от ${d.power}`);
    }
    if (before.state.turn % every === 0) console.log(watchLine(before, seat, number));
  }, enriched(seat, values.friend!));
  process.exit(0);
}
const [from, to = from] = values.worlds!.split('-').map(Number) as [number, number?];
const lines: Line[] = values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Line) : [];
for (let n = from; n <= to!; n++)
  for (const seat of ['england', 'france', 'holland', 'portugal', 'spain', 'sweden']) {
    if (lines.some((l) => l.world === n && l.seat === seat)) continue;
    const line = trial(n, seat, Number(values.turns));
    if (!line) continue;
    lines.push(line);
    if (values.save) appendFileSync(values.save, `${JSON.stringify(line)}\n`);
  }
const mean = (list: readonly number[]): string => (list.reduce((a, b) => a + b, 0) / (list.length || 1)).toFixed(1);
for (const isle of [false, true]) {
  const all = lines.filter((l) => l.isle === isle && l.world >= from && l.world <= to!);
  if (!all.length) continue;
  const first = all.map((l) => Math.min(l.struck ?? Infinity, isle ? (l.shut ?? Infinity) : Infinity));
  console.log(`${isle ? 'Остров' : 'Материк'}: партий ${all.length}; первая атака${isle ? ' или блокада' : ''} — медиана ${median(first)}, без неё ${first.filter((n) => n === Infinity).length}; воюют с ним к ходам ${MARKS.join('/')}: ${MARKS.map((_, i) => mean(all.map((l) => l.foes[i]!))).join('/')}; областей потеряно ${MARKS.map((_, i) => mean(all.map((l) => l.lost[i]!))).join('/')}; потерял или пал к 60-му ${all.filter((l) => l.lost[1]! > 0).length}, пал ${all.filter((l) => l.fell).length}`);
}
