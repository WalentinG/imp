// «Начало», паспорт выбранной страны: флаг, земля по карте мира и всё, с чем она начнёт, — из самой партии.
import type { Game, PowerId } from '@imp/rules';
import type { Bundle, RegimentKind, ShipKind, TechId } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { flag, type Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { amount, figure, titled } from './economyParts.ts';
import type { Found } from './party.ts';
import { landOf, OF } from './startLand.ts';
import { techPicture } from './techFace.ts';
import { powerName, word } from './words.ts';

export interface Gift {
  readonly goods: Bundle;
  readonly regiments: readonly RegimentKind[];
  readonly ships: readonly ShipKind[];
  readonly techs: readonly TechId[];
}

/** Набор страны в этом мире: настройки `extra`, с которыми начнётся партия. */
export function giftOf({ made }: Found, me: PowerId): Gift {
  const extra = <T>(module: string, none: T): T => (made.options.modules?.[module] as { extra?: Record<string, T> } | undefined)?.extra?.[me] ?? none;
  return { goods: extra('stock', {}), regiments: extra('army', []), ships: extra('navy', []), techs: extra('technology', []) };
}

const counted = <K extends string>(list: readonly K[]): [K, number][] => [...new Set(list)].map((kind) => [kind, list.filter((k) => k === kind).length]);
const plus = (n: number): HTMLElement | null => (n > 0 ? el('small', { className: 'more', textContent: `+${n} сверх общего` }) : null);
const item = (picture: HTMLElement, name: string, n: number, more = 0): HTMLElement =>
  el('span', { className: 'gift' }, picture, el('span', {}, el('span', { textContent: n > 1 ? `${titled(name)} ×${n}` : titled(name) }), plus(more)));
const chip = (text: string, tone = ''): HTMLElement => el('span', { className: `chip ${tone}`, textContent: text });

/** «Англия» → «Англию»: для кнопки «Новая партия за …». */
export const accusative = (name: string): string => name.replace(/я$/, 'ю').replace(/а$/, 'у');

function passportLine(game: Game, id: PowerId): { line: string; island: boolean } {
  const { provinces, neighbors } = landOf(game, id);
  const n = provinces % 10 === 1 && provinces % 100 !== 11 ? 'область' : [2, 3, 4].includes(provinces % 10) && ![12, 13, 14].includes(provinces % 100) ? 'области' : 'областей';
  const island = !neighbors.length;
  const near = island ? 'соседи — за морем' : `соседи: ${neighbors.map(powerName).join(', ')}`;
  return { line: [island && 'остров', `${provinces} ${n}`, near].filter(Boolean).join(' · '), island };
}

function landBars(game: Game, id: PowerId): HTMLElement {
  const { kinds, cells, much, little } = landOf(game, id);
  const top = Math.max(...kinds.map((k) => k.cells), 1);
  return el('div', { className: 'terrain' }, ...kinds.map(({ code, cells: n }) => {
    const tone = code === much ? 'much' : code === little ? 'little' : '';
    const share = Math.round((100 * n) / cells);
    return el('div', { className: `kind ${tone}`, title: `${word('terrain', code)}: ${n} клеток из ${cells}` },
      el('span', { textContent: titled(word('terrain', code)) }),
      el('i', {}, Object.assign(el('i'), { style: `width:${Math.round((100 * n) / top)}%` })),
      el('b', { textContent: tone === 'much' ? 'много' : tone === 'little' ? 'мало' : `${share}%` }));
  }));
}

/** Склад, казна, корабли, полки, отряды и науки страны в первый ход; прибавка мира отмечена. */
function startKit(game: Game, found: Found, id: PowerId): HTMLElement[] {
  const gift = giftOf(found, id);
  const { modules } = game.state;
  const shelf = (modules[STOCK] as StockState)[id] as unknown as Record<string, number>;
  const goods = Object.entries(shelf).filter(([good, n]) => good !== 'money' && good !== 'limit' && n > 0);
  const extra = (good: string): number => (gift.goods as Record<string, number>)[good] ?? 0;
  const ships = counted((modules[NAVY] as NavyState).ships.filter((s) => s.owner === id).map((s) => s.kind));
  const regiments = counted((modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === id).map((r) => r.kind));
  const units = counted((modules[CIVILIANS] as CiviliansState).units.filter((u) => u.power === id).map((u) => u.kind));
  const more = <K extends string>(list: readonly K[], kind: K): number => list.filter((k) => k === kind).length;
  return [
    el('div', { className: 'goods-row' },
      ...goods.map(([good, n]) => el('span', { className: 'sgood' }, amount(good, n), extra(good) > 0 && el('small', { className: 'more', textContent: `+${extra(good)}` }))),
      el('span', { className: 'sgood purse' }, amount('money', shelf.money ?? 0), extra('money') > 0 && el('small', { className: 'more', textContent: `+${extra('money')}` }))),
    el('div', { className: 'gifts' },
      ...ships.map(([kind, n]) => item(figure('ships', kind), word('ship', kind), n, more(gift.ships, kind))),
      ...regiments.map(([kind, n]) => item(figure('regiments', kind), word('regiment', kind), n, more(gift.regiments, kind))),
      ...units.map(([kind, n]) => item(figure('units', kind), word('unit', kind), n)),
      ...gift.techs.map((tech) => item(techPicture(tech), word('tech', tech), 1, 1))),
  ];
}

export function startCountry(scene: Scene, game: Game, found: Found, id: PowerId): HTMLElement[] {
  const { line, island } = passportLine(game, id);
  const { much, little } = landOf(game, id);
  return [
    el('div', { className: 'passport' }, flag(scene, id), el('div', {}, el('h2', { textContent: powerName(id) }), el('p', { className: 'soft', textContent: line }))),
    el('div', { className: 'chips' }, island && chip('остров'), much && chip(`много ${OF[much]}`, 'much'), little && chip(`мало ${OF[little]}`, 'little')),
    el('h3', { textContent: 'Земля страны' }),
    landBars(game, id),
    el('h3', { textContent: 'На старте' }),
    ...startKit(game, found, id),
  ];
}
