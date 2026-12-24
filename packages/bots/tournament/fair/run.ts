// Запуск турнира «Честной карты»: npm run tournament:fair. В npm test не входит.
//   --sample even,skewed,mixed,kits,party,real   выборки (game.ts); без ключа — все шесть
//   --worlds 1-100               номера миров; те, что не вышли, пропускаются
//   --turns 150                  до какого хода играть
//   --try '{"characters":{"holland":{"since":40}}}'   пробные числа на этот запуск (../trial.ts); у каждой пробы свой файл --save
//   --save файл                  дописывать итог каждого мира и пропускать уже сыгранные: так прогон идёт частями
// Сменился бот, правила, цена или --turns — начинай новый файл.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { bot } from '../../src/index.ts';
import { TURNS } from '../play.ts';
import { SAMPLES, fair, worldOf, type FairWorld, type Sample } from './game.ts';
import { fairReport } from './report.ts';
import { tryOut, type Trial } from '../trial.ts';

const { values } = parseArgs({ options: { sample: { type: 'string' }, worlds: { type: 'string', default: '1-10' }, turns: { type: 'string', default: String(TURNS) }, save: { type: 'string' }, try: { type: 'string' } } });
if (values.try) tryOut(JSON.parse(values.try) as Trial);
const samples = (values.sample?.split(',') ?? SAMPLES) as Sample[];
const [from, to = from] = values.worlds!.split('-').map(Number) as [number, number?];
const wrong = samples.filter((s) => !SAMPLES.includes(s));
if (wrong.length || !(from >= 1 && to! >= from)) throw new Error(`Не понял: ${wrong.join(', ') || values.worlds}`);

const read = (): FairWorld[] => (values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as FairWorld) : []);
const lines = read();
for (let n = from; n <= to!; n++)
  for (const sample of samples) {
    if (lines.some((l) => l.sample === sample && l.world === n)) continue;
    const world = worldOf(sample, n);
    if (!world) continue;
    const line = fair(sample, world, bot, Number(values.turns));
    lines.push(line);
    if (values.save) appendFileSync(values.save, `${JSON.stringify(line)}\n`);
  }

// Итог — по всему файлу: другие его части могли сыграть раньше или рядом.
const all = values.save ? read() : lines;
for (const sample of samples) console.log(fairReport(sample, all.filter((l) => l.sample === sample)));
