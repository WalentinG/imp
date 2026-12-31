// Мерка «сопротивление»: по ней принимают работу над ботами. Настоящая партия мира @imp/worlds, шесть ботов с планами партии.
//   node tournament/resist.ts --worlds 1-9      из packages/bots; --turns 250, --bot previous — прежним ботом
//   --save файл.jsonl   дописывать итог мира и пропускать сыгранные
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { bot, previous } from '../src/index.ts';
import { worldOf } from './fair/game.ts';
import { resist, type Line } from './resist/game.ts';
import { resistReport } from './resist/report.ts';

const { values } = parseArgs({ options: { worlds: { type: 'string', default: '1-9' }, turns: { type: 'string', default: '250' }, bot: { type: 'string', default: 'bot' }, save: { type: 'string' } } });
const [from, to = from] = values.worlds!.split('-').map(Number) as [number, number?];
const read = (): Line[] => (values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Line) : []);
const lines = read();
for (let n = from; n <= to!; n++) {
  // Мир с этим номером не вышел — его сыграет следующий номер сам за себя.
  const world = worldOf('real', n);
  if (!world || lines.some((l) => l.world === n)) continue;
  const line = resist(world, values.bot === 'previous' ? previous : bot, Number(values.turns));
  lines.push(line);
  if (values.save) appendFileSync(values.save, `${JSON.stringify(line)}\n`);
}
const all = (values.save ? read() : lines).filter((l) => l.world >= from && l.world <= to!).sort((a, b) => a.world - b.world);
console.log(resistReport(all));
