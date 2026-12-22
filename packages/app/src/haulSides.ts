// Края «Перевозки»: полотно с итогом и трюмами, свитки «Нужно в ход» и корабль, строки «Пропадёт». Числа — `foodBudget.ts`, `foodLands.ts`, `haulRows.ts`, `freight.ts`.
import type { Game, PowerId } from '@imp/rules';
import { FOODS } from '@imp/rules/content';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { foodBudget } from './foodBudget.ts';
import { luxuryOf } from './foodLands.ts';
import { WHY, type Lost, type Why } from './freight.ts';
import type { HoldUse } from './haulRows.ts';
import { ships, type HoldSplit } from './holdSplit.ts';
import { icon } from './icons.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

const line = (label: string, n: number | string, said: string, mood = ''): HTMLElement =>
  named(el('span', { className: `hl-line ${mood}` }, el('small', { textContent: label }), el('b', { textContent: String(n) })), said);

/** Еда хода словами: на сколько хватит запаса. */
function foodWord(net: number, lasts: number | null): string {
  if (lasts !== null) return lasts ? `хватит на ${lasts} ход.` : 'голод в этот ход';
  return net ? `запас +${net}` : 'запас цел';
}

const threeFoods = (): HTMLElement => el('span', { className: 'hl-foods' }, ...FOODS.map((good) => figure('goods', good)));

/** Левый свиток: еда — едоки, привезут, склад, на сколько хватит (касание — окно «Еда») — и роскошь обученным: нужно из того, что есть. */
export function needRoll(seen: Game, draft: Draft, me: PowerId, open: () => void): HTMLElement[] {
  const { rows, mouths, coming, net, lasts } = foodBudget(seen, draft, me);
  const eat = mouths.workers + mouths.ships + mouths.regiments;
  const stock = rows.reduce((sum, r) => sum + r.stock, 0);
  const food = named(button('', open, 'sh-bare hl-need'), `Еда: едят ${eat}, привезут ${coming}, на складе ${stock}`);
  food.append(el('h3', { textContent: 'Нужно в ход' }), threeFoods(),
    line('едят', eat, `Едоков: ${eat}, каждому 1 еда за ход`), line('привезут', coming, `Еды привезут: ${coming}`), line('склад', stock, `Еды на складе: ${stock}`),
    el('b', { className: `hl-last ${net < 0 ? 'bad' : 'good'}`, textContent: foodWord(net, lasts) }));
  const luxury = el('div', { className: 'hl-lux' }, ...luxuryOf(seen, draft, me).rows.map(({ level, good, need, have }) => {
    const said = `${titled(word('good', good))}: нужно ${need}, есть ${have} (${word('worker', level)})`;
    return named(el('span', { className: `hl-want${need ? '' : ' none'}${have < need ? ' bad' : ''}` }, figure('goods', good), el('b', { textContent: need ? `${have}/${need}` : '0' })), said);
  }));
  return [food, luxury];
}

/** Правый свиток: корабль и трюмы дома — всего, грузу, сделкам рынка, свободно; ниже — что в море. */
export function shipRoll(use: HoldUse, split: HoldSplit): HTMLElement[] {
  const fleet = split.away ? `В море ${ships(split.away)}${split.leaving ? `, из них уходят сейчас ${split.leaving}` : ''}` : 'Все корабли дома';
  return [
    named(el('div', { className: 'hl-ship' }, figure('ships', 'carrack', 'ship:merchant'), el('b', { textContent: String(use.all) }), el('small', { textContent: 'трюмов дома' })), `Дома ${ships(split.ships)}, трюмов ${use.all}`),
    el('div', { className: 'hl-uses' },
      line('перевозка', use.haul, `Грузу из портов: ${use.haul}`, 'by-sea'), line('рынок', use.trade, use.short ? `Рынку не хватит трюмов: ${use.short}` : `Сделкам рынка: ${use.trade}`, use.short ? 'bad' : ''),
      line('свободно', use.free, `Свободных трюмов: ${use.free}`), line('в море', use.sea, fleet, 'out')),
  ];
}

/** Полоса трюмов: клетка — трюм, синяя везёт груз, золотая — сделку рынка, пустая свободна. */
export const holdBar = (use: HoldUse): HTMLElement =>
  named(el('span', { className: 'hl-holds' }, ...Array.from({ length: use.all }, (_, i) => el('i', { className: i < use.haul ? 'sea' : i < use.haul + use.trade ? 'trade' : '' }))),
    `Трюмы: грузу ${use.haul}, рынку ${use.trade}, свободно ${use.free}`);

/** Легенда полос листа; место у неё одно с ответом «почему нельзя». */
export const legend = (): HTMLElement[] => ([['land', 'по суше, сама'], ['sea', 'морем, в трюме'], ['port', 'ждёт в порту']] as const)
  .map(([kind, text]) => el('span', {}, el('i', { className: kind }), text));

const SHORT: Readonly<Record<Why, string>> = { road: 'нет дороги', level: 'мала дорога', holds: 'нет трюмов', caught: 'поймал враг', other: '' };
const LEADS: Partial<Record<Why, string>> = { road: 'позвать инженера', level: 'в науку' };

/** Что пропадёт, по причинам: значки, сколько всего и почему; касание ведёт к делу. `limit` — больше значков не влезет. */
export function lostRows(lost: readonly Lost[], fix: (why: Why) => void, holdsFix: string, limit: number): HTMLElement[] {
  return lost.map(({ why, goods }) => {
    const all = Object.entries(goods).filter(([, n]) => n).sort(([, a], [, b]) => b! - a!);
    const said = `${titled(WHY[why])}: ${all.map(([good, n]) => `${word('good', good)} ${n}`).join(', ')}`;
    const b = named(button('', () => fix(why), 'sh-bare hl-lost'), `${said} — ${LEADS[why] ?? holdsFix}`);
    b.append(el('span', {}, ...all.slice(0, limit).map(([good]) => figure('goods', good)), el('b', { textContent: `−${all.reduce((sum, [, n]) => sum + n!, 0)}` })), el('small', { textContent: `${SHORT[why]}${lost.length > 2 && limit < 2 ? '' : ' ›'}` }));
    return b;
  });
}

/** Строка о еде на телефоне. */
export function foodLine(seen: Game, draft: Draft, me: PowerId, open: () => void): HTMLElement {
  const { mouths, coming, net, lasts } = foodBudget(seen, draft, me);
  const eat = mouths.workers + mouths.ships + mouths.regiments;
  const b = named(button('', open, 'sh-bare hl-foodline'), `Еда: едят ${eat}, привезут ${coming}`);
  b.append(threeFoods(), el('span', {}, 'едят ', el('b', { textContent: String(eat) }), ', привезут ', el('b', { textContent: String(coming) })), el('b', { className: net < 0 ? 'bad' : 'good', textContent: foodWord(net, lasts) }));
  return b;
}
