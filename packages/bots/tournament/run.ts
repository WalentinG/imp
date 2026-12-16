// Запуск турнира: npm run tournament. В npm test не входит.
//   --rival previous|first|seats|characters   с кем играть; seats — замер мест шестью одинаковыми ботами, characters — шестью с характерами; без ключа — обе версии
//   --map border,islands           карты; без ключа — все три
//   --games 1-25                   номера партий
//   --save файл                    дописывать итог каждого номера и пропускать уже сыгранные: так прогон идёт частями
// Сменился бот или правила — начинай новый файл: старые итоги уже не его.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { bot, first, previous } from '../src/index.ts';
import { casts, type Casts } from './cast.ts';
import { MAP_NAMES, type MapName } from './maps.ts';
import { match, seats, type Match, type Seats } from './match.ts';
import { castReport, matchReport, seatsReport } from './report.ts';
import { accepted } from './score.ts';

const RIVALS = { previous, first } as const;
type Task = keyof typeof RIVALS | 'seats' | 'characters';
type Line = { readonly task: Task } & (Match | Seats | Casts);

const { values } = parseArgs({ options: { rival: { type: 'string' }, map: { type: 'string' }, games: { type: 'string', default: '1-25' }, save: { type: 'string' } } });
const tasks = (values.rival?.split(',') ?? ['previous', 'first']) as Task[];
const maps = (values.map?.split(',') ?? MAP_NAMES) as MapName[];
const [from, to = from] = values.games!.split('-').map(Number) as [number, number?];
const alone = (t: Task): t is 'seats' | 'characters' => t === 'seats' || t === 'characters';
const wrong = [...tasks.filter((t) => !alone(t) && !(t in RIVALS)), ...maps.filter((m) => !MAP_NAMES.includes(m))];
if (wrong.length || !(from >= 1 && to! >= from)) throw new Error(`Не понял: ${wrong.join(', ') || values.games}`);

const read = (): Line[] => (values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Line) : []);
const lines = read();
for (const map of maps)
  for (let seed = from; seed <= to!; seed++)
    for (const task of tasks) {
      if (lines.some((l) => l.task === task && l.map === map && l.seed === seed)) continue;
      // Прежняя версия пока та же, что первая: второй раз партии не играются.
      const twin = alone(task) ? undefined : lines.find((l) => !alone(l.task) && l.task !== task && l.map === map && l.seed === seed && RIVALS[l.task] === RIVALS[task]);
      const line: Line = twin ? { ...twin, task } : { task, ...(task === 'seats' ? seats(map, seed, bot) : task === 'characters' ? casts(map, seed, bot) : match(map, seed, bot, RIVALS[task])) };
      lines.push(line);
      if (values.save) appendFileSync(values.save, `${JSON.stringify(line)}\n`);
      else console.error(JSON.stringify(line));
    }

// Итог — по всему файлу: другие его части могли сыграть раньше или рядом.
const all = values.save ? read() : lines;
const of = (task: Task): never[] => all.filter((l) => l.task === task && maps.includes(l.map)) as never[];
for (const task of tasks) console.log(task === 'seats' ? seatsReport(of(task), maps) : task === 'characters' ? castReport(of(task), maps) : matchReport(task, of(task), maps));
if (tasks.includes('previous') && tasks.includes('first')) console.log(`Новый бот ${accepted({ previous: of('previous'), first: of('first') }, MAP_NAMES) ? 'принят' : 'не принят'} (Ъ35–Ъ37)`);
