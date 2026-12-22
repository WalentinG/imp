// Найм, сделка: цена одного («нужно / осталось»), «−», число, «+», «можно ещё n» или чего не хватает; у закрытого — какая наука откроет.
import { RECIPES, WORKER_LEVELS, type RecipeId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { button, el } from './dom.ts';
import { check } from './draft.ts';
import { fits, leftOf, priceOf, pupilOf } from './economyLimits.ts';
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
export function lackOf({ seen, me, draft }: Scene, line: Line): { code: string; n: number } | null {
  const [code, n] = Object.entries(costOf(line)).map(([good, need]) => [good, need - leftOf(seen, draft, me, good)] as const).find(([, short]) => short > 0) ?? [];
  return code ? { code, n: n! } : null;
}

/** Картинка товара или рабочего из цены. */
export const codePic = (code: string): HTMLElement => figure(isWorker(code) ? 'workers' : 'goods', code);

function price(scene: Scene, { line, tech }: Recruit): HTMLElement {
  const cost = Object.entries(costOf(line));
  return el('div', { className: `hr-price n${cost.length}` }, ...cost.map(([code, need]) => {
    const left = leftOf(scene.seen, scene.draft, scene.me, code);
    const bad = !tech && left < need;
    const node = el('span', { className: bad ? 'bad' : '' }, codePic(code), el('b', { textContent: String(need) }), code !== 'money' && el('small', { textContent: `/ ${Math.max(0, left)}` }));
    node.role = 'img';
    return named(node, `${nameOf(code)}: нужно ${need}, осталось ${Math.max(0, left)}`);
  }));
}

/** Под числом: сколько ещё можно, а нельзя — чего нет и где взять. */
function hint(scene: Scene, { line }: Recruit, remedy: Remedy): HTMLElement | null {
  const { seen, me, draft } = scene;
  const n = countOf(seen, draft, me, line);
  const room = roomFor(scene, line);
  if (room) return named(button(`можно ещё\u00a0${room}`, () => scene.set(withCount(seen, draft, me, line, n + room)), 'sh-bare hr-room'), `Взять все: ещё ${room}`);
  const lack = lackOf(scene, line);
  if (!lack) {
    const verdict = check(seen, orderWith(seen, draft, me, line, n + 1));
    return verdict.ok ? null : el('p', { className: 'hr-room bad', textContent: verdict.reason });
  }
  const said = `нет: ${nameOf(lack.code)} ${lack.n}`;
  const made = (Object.keys(RECIPES) as RecipeId[]).some((id) => RECIPES[id].output === lack.code && recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id));
  if (isWorker(lack.code)) return named(button(said, remedy.recruit, 'sh-bare hr-room bad'), 'Принять или обучить рабочих');
  return made ? named(button(said, remedy.make, 'sh-bare hr-room bad'), `Сделать на заводе: ${nameOf(lack.code)}`) : el('p', { className: 'hr-room bad', textContent: said });
}

export function deal(scene: Scene, who: Recruit, remedy: Remedy): HTMLElement {
  const { seen, me, draft } = scene;
  const { line, tech, kind } = who;
  return el('div', { className: 'eco hr-deal' }, price(scene, who),
    ...(tech ? [science(tech)] : [hint(scene, who, remedy), stepper(countOf(seen, draft, me, line), (to) => fits(seen, draft, me, line, to), (to) => scene.set(withCount(seen, draft, me, line, to)), { name: kind })]));
}
