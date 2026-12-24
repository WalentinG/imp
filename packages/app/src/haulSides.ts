// Края «Перевозки»: полотно с полосой трюмов и правый свиток с кораблём. Левый — `needSide.ts`. Числа — `haulRows.ts`.
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import type { HoldUse } from './haulRows.ts';
import { ships, type HoldSplit } from './holdSplit.ts';
import { named } from './shellParts.ts';

const line = (label: string, n: number | string, said: string, mood = ''): HTMLElement =>
  named(el('span', { className: `hl-line ${mood}` }, el('small', { textContent: label }), el('b', { textContent: String(n) })), said);

/** Правый свиток, как в оригинале: корабль и чем заняты трюмы — перевозка, рынок, море. */
export function shipRoll(use: HoldUse, split: HoldSplit): HTMLElement[] {
  const fleet = split.away ? `В море ${ships(split.away)}${split.leaving ? `, из них уходят сейчас ${split.leaving}` : ''}` : 'Все корабли дома';
  return [
    named(el('div', { className: 'hl-ship' }, figure('ships', 'carrack', 'ship:merchant')), `Дома ${ships(split.ships)}, трюмов ${use.all}`),
    line('Перевозка', use.haul, `Грузу из портов: ${use.haul}`),
    line('Рынок', use.trade, use.short ? `Рынку не хватит трюмов: ${use.short}` : `Сделкам рынка: ${use.trade}`, use.short ? 'bad' : ''),
    line('В море', use.sea, fleet),
  ];
}

/** Полоса трюмов: клетка — трюм, синяя везёт груз, золотая — сделку рынка, пустая свободна. */
export const holdBar = (use: HoldUse): HTMLElement =>
  named(el('span', { className: 'hl-holds' }, ...Array.from({ length: use.all }, (_, i) => el('i', { className: i < use.haul ? 'sea' : i < use.haul + use.trade ? 'trade' : '' }))),
    `Трюмы: грузу ${use.haul}, рынку ${use.trade}, свободно ${use.free}`);

/** Легенда полос листа; место у неё одно с ответом «почему нельзя». */
export const legend = (): HTMLElement[] => ([['land', 'по суше, сама'], ['sea', 'морем, в трюме'], ['port', 'ждёт в порту']] as const)
  .map(([kind, text]) => el('span', {}, el('i', { className: kind }), text));
