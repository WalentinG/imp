// Панель выбранных полков или кораблей: кто пойдёт, книга и четыре приказа, как в Imperialism II, роспуск и смелость флота (Щ24). Строки по видам под ней — `forceCard.ts`; на узком телефоне их место в книге.
import { COURAGES, type Courage } from '@imp/rules/content';
import { COURAGE_SAYS } from './courage.ts';
import { button, el } from './dom.ts';
import { titled } from './economyParts.ts';
import { hpBar } from './forceTiles.ts';
import { orderBar, type OrderButton } from './orderBar.ts';

export interface TroopFace {
  readonly art: HTMLElement;
  /** «Флот» или «Гарнизон» — на широком экране; на телефоне вместо строк по видам — кто пойдёт. */
  readonly title: string;
  /** Сколько трюмов у отмеченных кораблей: «6 трюмов»; у полков нет. */
  readonly room?: string;
  /** Имена отмеченных. */
  readonly names: readonly string[];
  /** Сколько войск этого рода на клетке всего. */
  readonly all: number;
  /** Средняя сила отмеченных, %. */
  readonly strength: number;
  readonly buttons: readonly OrderButton[];
  /** Вопрос вместо кнопок: точно ли распустить. */
  readonly sure: { readonly text: string; yes(): void; no(): void } | null;
  /** Смелость отмеченных кораблей; у них разная — `null`. У полков её нет. */
  readonly courage?: { readonly now: Courage | null; set(next: Courage): void };
  readonly shut: HTMLElement;
}

/** «Каракка»; разные виды — «Корабли». */
export const briefName = (names: readonly string[], many: string): string => titled(new Set(names).size === 1 ? names[0]! : many);
/** Сколько пойдёт: «×3», а не все — «2 из 3»; один одинокий — без числа. */
export const briefCount = (going: number, all: number): string => (going < all ? `${going} из ${all}` : going > 1 ? `×${going}` : '');

function braveBar({ now, set }: NonNullable<TroopFace['courage']>): HTMLElement {
  return el('span', { className: 'brave', role: 'radiogroup', ariaLabel: 'Смелость флота' }, ...COURAGES.map((c) => {
    const b = el('button', { type: 'button', className: c === now ? 'on' : '', title: COURAGE_SAYS[c], ariaLabel: COURAGE_SAYS[c], role: 'radio', ariaChecked: String(c === now), onclick: () => set(c) }, el('img', { src: `art/frame/${c}.svg`, alt: '' }));
    return b;
  }));
}

export function troopPanel({ art, title, room, names, all, strength, buttons, sure, courage, shut }: TroopFace, many: string): HTMLElement {
  return el('div', { className: 'unit fbrief' },
    el('div', { className: 'face' }, art),
    el('div', { className: 'say' }, el('h3', {}, el('span', { className: 'fwide', textContent: title }), el('span', { className: 'fthin', textContent: briefName(names, many) }), room ? el('small', { className: 'froom', textContent: room, title: 'Перевозят отмеченные: единица товара или полк — один трюм' }) : null), sure ? el('div', { className: 'sure' }, el('span', { textContent: sure.text }), button('Да', sure.yes, 'yes'), button('Нет', sure.no)) : orderBar(...buttons)),
    shut,
    el('div', { className: 'fline' },
      el('span', { className: 'bhp', title: `сила ${strength}%` }, hpBar(strength), el('b', { textContent: `${strength}%` }), el('small', { textContent: [briefCount(names.length, all), room].filter(Boolean).join(' · ') })),
      courage ? braveBar(courage) : null,
      courage ? el('p', { className: 'bravesay', textContent: courage.now ? titled(COURAGE_SAYS[courage.now].split(': ')[1]!) : 'Смелость у кораблей разная' }) : null));
}
