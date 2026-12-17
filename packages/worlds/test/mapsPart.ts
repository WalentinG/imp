// Часть ста миров в отдельном процессе: аргументы — с какого номера, через сколько, по какой. Ответ — миры и отказы по номерам.
import { Refusal, type World } from '../src/index.ts';
import { tryWorld } from '../src/world.ts';

/** Мир или причина отказа. */
export type Tried = readonly [n: number, world: World | string];

const [from, step, last] = process.argv.slice(2).map(Number) as [number, number, number];
const tried: Tried[] = [];
for (let n = from; n <= last; n += step)
  try {
    tried.push([n, tryWorld(n)]);
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    tried.push([n, error.message]);
  }
process.send!(tried);
