// Вкладка «Хозяйство»: склад и казна, рабочие и труд, план производства, приём и обучение, наём отрядов, полков и кораблей.
import type { Game } from '@imp/rules';
import { RECIPES, RECIPE_IDS, REGIMENTS, REGIMENT_KINDS, SHIPS, SHIP_KINDS, UNIT_COST, UNIT_KINDS, WORKERS, WORKER_LEVELS, type Bundle, type Good } from '@imp/rules/content';
import { CREDIT, type CreditState } from '@imp/rules/modules/credit';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { available } from '@imp/rules/modules/stock';
import { TECHNOLOGY, recipeOpen, regimentOpen, shipOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { Shipment } from '@imp/rules/modules/transport';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { labor, peasantsAsked, shelfOf, shortages, spending } from './economyNeeds.ts';
import { countOf, industry, more, planOf, withCount, type EconomyOrder, type Line } from './economyOrders.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { withTech, type TechRow } from './techText.ts';
import { word, type WordGroup } from './words.ts';

export interface EconomyScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

const goods = (bundle: Bundle): string => (Object.entries(bundle) as [Good, number][]).filter(([, n]) => n).map(([good, n]) => `${word('good', good)} ${n}`).join(', ') || 'ничего';
/** Причина отказа без кодов движка: имена уровней и рецептов — из словаря. */
const plain = (reason: string): string => reason.replace(/[a-z][A-Za-z]*/g, (code) => (word('worker', code) !== code ? word('worker', code) : word('recipe', code)));
/** Какая наука открывает строку: по полям `TECHS`. */
const OPENS: Partial<Record<EconomyOrder, (tech: TechRow, of: string) => boolean>> = {
  produce: (t, of) => t.recipe === of,
  train: (t, of) => t.training === of,
  hire: (t, of) => (of === 'merchant' ? !!t.merchants : of === 'railBuilder' && !!t.rails),
};
/** Чья иконка у строки: у рецепта — его товар, у корабля — его класс, у полка — род войск. */
const pictureOf = (order: EconomyOrder, of: string): string =>
  order === 'produce' ? RECIPES[of as keyof typeof RECIPES].output : order === 'build' ? `ship:${SHIPS[of as keyof typeof SHIPS].class}` : order === 'enlist' ? `arm:${REGIMENTS[of as keyof typeof REGIMENTS].arm}` : order === 'recruit' ? 'peasant' : of;
const title = (text: string): HTMLElement => el('h3', { textContent: text });
const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });

export function economyScreen(first: Party, actions: { draft(next: Draft): void }): EconomyScreen {
  const root = el('section', { className: 'pane' });

  function show(party: Party): void {
    const { me, draft } = party;
    const seen: Game = seenOf(party);

    /** Строка с числом и кнопками «−» и «+»; под недоступным «+» — причина из `check`. */
    function row(order: EconomyOrder, of: string, name: string, note: string): HTMLElement {
      const at: Line = { order, of };
      const n = countOf(seen, draft, me, at);
      const verdict = more(seen, draft, me, at);
      const step = (by: number): HTMLButtonElement => button(by > 0 ? '+' : '−', () => actions.draft(withCount(seen, draft, me, at, n + by)));
      const [less, add] = [step(-1), step(1)];
      less.disabled = n === 0;
      add.disabled = !verdict.ok;
      return el('div', { className: 'row' },
        el('span', {}, icon(pictureOf(order, of)), el('b', { textContent: name }), ` · ${note}`, !verdict.ok && el('small', { className: 'warn', textContent: ` — ${withTech(plain(verdict.reason), (t) => OPENS[order]?.(t, of) ?? false)}` })),
        el('span', { className: 'acts' }, less, el('b', { textContent: String(n) }), add));
    }
    const rows = (order: EconomyOrder, group: WordGroup, kinds: readonly string[], note: (kind: string) => string): HTMLElement[] =>
      kinds.map((kind) => row(order, kind, word(group, kind), note(kind)));

    const shelf = shelfOf(seen, me);
    const asked = spending(seen, draft, me);
    const short = shortages(seen, draft, me);
    const stock = (Object.keys(shelf) as (Good | 'limit')[]).filter((good): good is Good => good !== 'limit' && good !== 'money' && (shelf[good] > 0 || !!asked[good]));
    const credit = (seen.state.modules[CREDIT] as CreditState)[me];
    const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
    const workers = industry(seen).workers[me]!;
    const work = labor(seen, draft, me);
    const plan = planOf(seen, draft, me) as Readonly<Record<string, number>>;
    const shipped = party.events.map((e) => (e.type === 'transport/shipped' ? (e.data as Shipment) : null)).find((s) => s?.power === me);

    fill(root,
      short.length > 0 && line(`Не хватит на всё: ${short.map(({ what, need, have }) => `${what} — нужно ${need}, есть ${have}`).join('; ')}. Лишнему приказу склад откажет в конце хода.`, 'warn'),

      title('Склад и казна'),
      line(`Казна ${shelf.money} · предел долга ${shelf.limit} · можно потратить ${available(shelf, 'money')}${asked.money ? ` · по приказам ${asked.money}` : ''}${credit ? ` · ставка ${credit.rate}%` : ''}`),
      stock.length ? el('p', { className: 'goods' }, ...stock.map((good) => el('span', {}, icon(good), `${word('good', good)} ${shelf[good]}${asked[good] ? ` (нужно ${asked[good]})` : ''}`))) : line('Склад пуст.'),

      title('Рабочие и труд'),
      WORKER_LEVELS.some((level) => workers[level].total > 0)
        ? el('p', { className: 'goods' }, ...WORKER_LEVELS.filter((level) => workers[level].total > 0).map((level) => el('span', {}, icon(level), `${word('worker', level)}: ${workers[level].total}${workers[level].sick ? `, больных ${workers[level].sick}` : ''}`)))
        : line('Рабочих нет.'),
      line(`Труд на ход ${work.have}, план просит ${work.asked} · крестьян в полки и на корабли: ${peasantsAsked(draft, me)} · трюмы ${holdsOf(seen.state.modules[NAVY] as NavyState, me)}`),

      title('План производства'),
      line('План держится, пока его не сменить.', 'note'),
      ...rows('produce', 'recipe', RECIPE_IDS.filter((id) => recipeOpen(science, me, id) || plan[id]), (id) => `${goods(RECIPES[id as keyof typeof RECIPES].input)} → ${word('good', RECIPES[id as keyof typeof RECIPES].output)}`),

      title('Рабочие'),
      row('recruit', '', 'принять крестьянина', goods(WORKERS.peasant.cost)),
      ...rows('train', 'worker', WORKER_LEVELS.slice(1), (level) => `обучить: ${goods(WORKERS[level as keyof typeof WORKERS].cost)}`),

      title('Отряды'),
      ...rows('hire', 'unit', UNIT_KINDS, () => goods(UNIT_COST)),

      title('Полки'),
      line('На каждый полк и корабль уходит один крестьянин.', 'note'),
      ...rows('enlist', 'regiment', REGIMENT_KINDS.filter((kind) => regimentOpen(science, me, kind)), (kind) => goods(REGIMENTS[kind as keyof typeof REGIMENTS].cost)),

      title('Корабли'),
      ...rows('build', 'ship', SHIP_KINDS.filter((kind) => shipOpen(science, me, kind)), (kind) => `${goods(SHIPS[kind as keyof typeof SHIPS].cost)} · трюмов ${SHIPS[kind as keyof typeof SHIPS].holds}`),

      title('Прошлый ход'),
      shipped
        ? line(`Привезли по суше: ${goods(shipped.byLand)}; по воде: ${goods(shipped.byWater)} (трюмов занято ${shipped.holdsUsed}). Потеряно: ${goods(shipped.lost)}.`)
        : line('Перевозок ещё не было.', 'note'),
    );
  }

  show(first);
  return { root, show };
}
