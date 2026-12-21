// Запуск турнира: npm run tournament. В npm test не входит.
//   --rival previous|first|seats|characters|levels|activity   с кем играть; seats — замер мест шестью одинаковыми ботами, characters — шестью с характерами,
//                                  levels — бот на месте человека на пяти уровнях сложности; без ключа — обе версии;
//                                  activity — что видит человек: миры @imp/worlds по номерам --games, игрок --me стоит, 30 ходов
//                                  course — ход партии на мирах --games, 250 ходов: ямы и выход, рост к ходам 30, 60, 100, победа
//   --map border,islands           карты; без ключа — все три
//                                  newWorld — карта с Новым Светом, только по имени и не для версий бота
//   --games 1-25                   номера партий
//   --turns 150                    до какого хода играть characters
//   --try '{"stock":{"money":4000}}'   пробные числа склада, характеров или форы на этот запуск (trial.ts); у каждой пробы свой файл --save
//   --save файл                    дописывать итог каждого номера и пропускать уже сыгранные: так прогон идёт частями
// Сменился бот или правила — начинай новый файл: старые итоги уже не его.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { bot, first, previous } from '../src/index.ts';
import { casts, type Casts } from './cast.ts';
import { rungs, type Rungs } from './levels.ts';
import { MAPS, MAP_NAMES, type MapName } from './maps.ts';
import { match, seats, type Match, type Seats } from './match.ts';
import { castReport, levelsReport, matchReport, seatsReport } from './report.ts';
import { TURNS } from './play.ts';
import { accepted } from './score.ts';
import { activity, activityReport } from './activity.ts';
import { course, courseReport, type Course } from './course.ts';
import { tryOut, type Trial } from './trial.ts';

const RIVALS = { previous, first } as const;
type Alone = 'seats' | 'characters' | 'levels';
type Task = keyof typeof RIVALS | Alone;
type Line = { readonly task: Task } & (Match | Seats | Casts | Rungs);

const { values } = parseArgs({ options: { rival: { type: 'string' }, map: { type: 'string' }, games: { type: 'string', default: '1-25' }, save: { type: 'string' }, try: { type: 'string' }, turns: { type: 'string' }, me: { type: 'string', default: 'england' } } });
if (values.try) tryOut(JSON.parse(values.try) as Trial);
const tasks = (values.rival?.split(',') ?? ['previous', 'first']) as Task[];
if (tasks.includes('activity' as Task)) {
  const [a, b = a] = values.games!.split('-').map(Number) as [number, number?];
  const worlds = Array.from({ length: b! - a + 1 }, (_, i) => activity(a + i, values.me!, bot, Number(values.turns ?? 30)));
  console.log(activityReport(worlds));
  process.exit(0);
}
if (tasks.includes('course' as Task)) {
  const [a, b = a] = values.games!.split('-').map(Number) as [number, number?];
  const done = values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Course) : [];
  for (let world = a; world <= b!; world++) {
    if (done.some((c) => c.world === world)) continue;
    const one = course(world, () => bot, Number(values.turns ?? 250));
    done.push(one);
    if (values.save) appendFileSync(values.save, `${JSON.stringify(one)}\n`);
  }
  console.log(courseReport(done));
  process.exit(0);
}
const maps = (values.map?.split(',') ?? MAP_NAMES) as MapName[];
const [from, to = from] = values.games!.split('-').map(Number) as [number, number?];
const ALONE = { seats: (map, seed) => seats(map, seed, bot), characters: (map, seed) => casts(map, seed, bot, Number(values.turns ?? TURNS)), levels: (map, seed) => rungs(map, seed, bot) } as const satisfies Record<Alone, (map: MapName, seed: number) => Seats | Casts | Rungs>;
const REPORTS = { seats: seatsReport, characters: castReport, levels: levelsReport } as const;
const alone = (t: Task): t is Alone => t in ALONE;
const wrong = [...tasks.filter((t) => !alone(t) && !(t in RIVALS)), ...maps.filter((m) => !(m in MAPS))];
if (wrong.length || !(from >= 1 && to! >= from)) throw new Error(`Не понял: ${wrong.join(', ') || values.games}`);

const read = (): Line[] => (values.save && existsSync(values.save) ? readFileSync(values.save, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Line) : []);
const lines = read();
for (const map of maps)
  for (let seed = from; seed <= to!; seed++)
    for (const task of tasks) {
      if (lines.some((l) => l.task === task && l.map === map && l.seed === seed)) continue;
      // Прежняя версия пока та же, что первая: второй раз партии не играются.
      const twin = alone(task) ? undefined : lines.find((l) => !alone(l.task) && l.task !== task && l.map === map && l.seed === seed && RIVALS[l.task] === RIVALS[task]);
      const line: Line = twin ? { ...twin, task } : { task, ...(alone(task) ? ALONE[task](map, seed) : match(map, seed, bot, RIVALS[task])) };
      lines.push(line);
      if (values.save) appendFileSync(values.save, `${JSON.stringify(line)}\n`);
      else console.error(JSON.stringify(line));
    }

// Итог — по всему файлу: другие его части могли сыграть раньше или рядом.
const all = values.save ? read() : lines;
const of = (task: Task): never[] => all.filter((l) => l.task === task && maps.includes(l.map)) as never[];
for (const task of tasks) console.log(alone(task) ? REPORTS[task](of(task), maps) : matchReport(task, of(task), maps));
if (tasks.includes('previous') && tasks.includes('first')) console.log(`Новый бот ${accepted({ previous: of('previous'), first: of('first') }, MAP_NAMES) ? 'принят' : 'не принят'} (Ъ35–Ъ37)`);
