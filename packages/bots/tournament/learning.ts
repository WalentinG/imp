// Мерка «учёба»: какие науки боты с разными планами открывают и к какому ходу, насколько их наборы разные и что куплено впустую. Партия та же, что у `resist`, поэтому её строка пишется заодно.
//   node tournament/learning.ts --worlds 1-4 --save /tmp/l.jsonl --resist /tmp/r.jsonl      из packages/bots; --turns 250, --bot previous
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { PowerId } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import { bot, planOf, previous, type Bot, type Plan } from '../src/index.ts';
import { powersOf, tec } from '../src/bot/parts.ts';
import { worldOf } from './fair/game.ts';
import { RIPE, inUse, wasted } from './learning/count.ts';
import { learningReport, type Pupil } from './learning/report.ts';
import { SIX } from './maps.ts';
import { resist } from './resist/game.ts';

const { values } = parseArgs({ options: { worlds: { type: 'string', default: '1-4' }, turns: { type: 'string', default: '250' }, bot: { type: 'string', default: 'bot' }, save: { type: 'string' }, resist: { type: 'string' } } });
const [from, to = from] = values.worlds!.split('-').map(Number) as [number, number?];
const read = (): Pupil[] => (values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Pupil) : []);
const pupils = read();
const one = values.bot === 'previous' ? previous : bot;
for (let n = from; n <= to!; n++) {
  const world = worldOf('real', n);
  if (!world || pupils.some((p) => p.world === n)) continue;
  const used = new Map<PowerId, Set<TechId>>();
  const last = new Map<PowerId, { turn: number; since: Pupil['since'] }>();
  // Бот под наблюдением: ход его тот же, а мерка каждый ход видит его партию.
  const watched: Bot = (game, power, character) => {
    if (powersOf(game).includes(power)) {
      const { known, since = {} } = tec(game)[power]!;
      const done = used.get(power) ?? new Set();
      used.set(power, done);
      for (const id of known) if (!done.has(id) && inUse(game, power, id)) done.add(id);
      last.set(power, { turn: game.state.turn, since });
    }
    return one(game, power, character);
  };
  const line = resist(world, watched, Number(values.turns));
  if (values.resist) appendFileSync(values.resist, `${JSON.stringify(line)}\n`);
  const fresh = SIX.map((power): Pupil => {
    const { turn, since } = last.get(power)!;
    return { world: n, power, plan: planOf(power, n) as Plan, last: turn, won: line.winner === power, since, wasted: wasted(since, [...used.get(power)!], turn - RIPE) };
  });
  pupils.push(...fresh);
  if (values.save) appendFileSync(values.save, fresh.map((p) => `${JSON.stringify(p)}\n`).join(''));
}
console.log(learningReport(pupils.filter((p) => p.world >= from && p.world <= to!)));
