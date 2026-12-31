// Найм: цена одного, заказ и доступность следующего.
import { RECIPES, WORKER_LEVELS, type RecipeId, type WorkerLevel } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { button, el } from './dom.ts';
import { check } from './draft.ts';
import { fits, idleOf, leftOf, priceOf, pupilOf } from './economyLimits.ts';
import { countOf, orderWith, withCount, type Line } from './economyOrders.ts';
import { figure, science, type Scene } from './economyParts.ts';
import type { Recruit } from './hireRoster.ts';
import { named } from './shellParts.ts';
import { stepper } from './stepper.ts';
import { word } from './words.ts';

/** Куда ведёт нехватка: рабочих принимают в «Рабочих», изделие делает «Завод». */
export interface Remedy {
  make(): void;
  recruit(): void;
}

/** Больше за раз не предлагаем: дальше число набирают удержанием. */
const MOST = 99;
const isWorker = (code: string): boolean => (WORKER_LEVELS as readonly string[]).includes(code);
/** Сколько свободно: товара — на складе, рабочих — не занятых заводом. */
const spare = ({ seen, me, draft }: Scene, code: string): number => (isWorker(code) ? idleOf(seen, draft, me, code as WorkerLevel) : leftOf(seen, draft, me, code));
/** Люди есть, но все нужны заводу. */
const atPlant = (scene: Scene, code: string, need: number): boolean => isWorker(code) && spare(scene, code) < need && leftOf(scene.seen, scene.draft, scene.me, code) >= need;
const nameOf = (code: string): string => word('good', word('worker', code));

/** Цена одного: товары и человек, которого заберут. */
export const costOf = (line: Line): Readonly<Record<string, number>> => ({ ...(line.order === 'train' ? { [pupilOf(line.of)]: 1 } : {}), ...priceOf(line) });

/** Сколько ещё можно сверх поставленного. */
export function roomFor({ seen, me, draft }: Scene, line: Line): number {
  const n = countOf(seen, draft, me, line);
  let more = 0;
  while (more < MOST && fits(seen, draft, me, line, n + more + 1)) more++;
  return more;
}

/** Чего не хватает на ещё одного: первое по цене и сколько. */
export function lackOf(scene: Scene, line: Line): { code: string; n: number } | null {
  const [code, n] = Object.entries(costOf(line)).map(([good, need]) => [good, need - spare(scene, good)] as const).find(([, short]) => short > 0) ?? [];
  return code ? { code, n: n! } : null;
}

/** Картинка товара или рабочего из цены. */
export const codePic = (code: string): HTMLElement => figure(isWorker(code) ? 'workers' : 'goods', code);

function price(scene: Scene, { line, tech }: Recruit, remedy: Remedy): HTMLElement {
  const cost = Object.entries(costOf(line));
  return el('div', { className: `hr-price n${cost.length}` }, ...cost.map(([code, need]) => {
    const left = spare(scene, code);
    const busy = atPlant(scene, code, need);
    const bad = !tech && left < need;
    const node = el('span', { className: bad ? 'bad' : '' }, codePic(code), el('b', { textContent: String(need) }), code !== 'money' && el('small', { textContent: `/ ${Math.max(0, left)}` }));
    const description = `${nameOf(code)}: нужно ${need}, ${busy ? 'свободных' : 'осталось'} ${Math.max(0, left)}${busy ? ', остальные заняты на заводе' : ''}`;
    if (bad) {
      const { seen, me } = scene;
      const made = busy || (Object.keys(RECIPES) as RecipeId[]).some((id) => RECIPES[id].output === code && recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id));
      if (isWorker(code) || made) {
        const link = button('', made ? remedy.make : remedy.recruit, 'sh-bare');
        link.append(...Array.from(node.childNodes));
        node.append(named(link, `${description}. Открыть ${made ? 'завод' : 'рабочих'}`));
        return node;
      }
    }
    node.role = 'img';
    return named(node, description);
  }));
}

/** Почему нельзя ещё одного, если цена этого не говорит: люди на заводе или прочие ограничения приказа. */
function hint(scene: Scene, { line }: Recruit): HTMLElement | null {
  const { seen, me, draft } = scene;
  const next = countOf(seen, draft, me, line) + 1;
  if (fits(seen, draft, me, line, next)) return null;
  if (Object.entries(costOf(line)).some(([code, need]) => atPlant(scene, code, need))) return el('p', { className: 'hr-room bad', textContent: 'Рабочие заняты на заводе' });
  if (lackOf(scene, line)) return null;
  const verdict = check(seen, orderWith(seen, draft, me, line, next));
  return verdict.ok ? null : el('p', { className: 'hr-room bad', textContent: verdict.reason });
}

export function deal(scene: Scene, who: Recruit, remedy: Remedy): HTMLElement {
  const { seen, me, draft } = scene;
  const { line, tech, kind } = who;
  const cost = price(scene, who, remedy);
  const label = { produce: 'Цена', enlist: 'Цена за полк', build: 'Цена за корабль', hire: 'Цена за отряд', train: 'Обучение', recruit: 'Найм' }[line.order];
  cost.prepend(el('strong', { textContent: label }));
  return el('div', { className: 'eco hr-deal' }, cost,
    ...(tech ? [science(tech)] : [stepper(countOf(seen, draft, me, line), (to) => fits(seen, draft, me, line, to), (to) => scene.set(withCount(seen, draft, me, line, to)), { name: kind }), hint(scene, who)]));
}
