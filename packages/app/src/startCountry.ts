// «Начало», выбранная страна: флаг, области и то, что она получает сверх общего, — из настроек мира.
import type { PowerId } from '@imp/rules';
import type { Bundle, RegimentKind, ShipKind, TechId } from '@imp/rules/content';
import { flag, lands, type Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { amount, figure, titled } from './economyParts.ts';
import type { Found } from './party.ts';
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

const item = (picture: HTMLElement, name: string, n = 1): HTMLElement => el('span', { className: 'gift' }, picture, el('span', { textContent: titled(name) }), n > 1 && el('b', { textContent: `×${n}` }));
const counted = <K extends string>(list: readonly K[]): [K, number][] => [...new Set(list)].map((kind) => [kind, list.filter((k) => k === kind).length]);

export function startCountry(scene: Scene, found: Found, id: PowerId): HTMLElement[] {
  const { goods, regiments, ships, techs } = giftOf(found, id);
  return [
    el('h2', {}, flag(scene, id), powerName(id), lands(scene, id)),
    el('p', { className: 'soft', textContent: 'Получает сверх общего' }),
    el('div', { className: 'gifts' },
      ...counted(ships).map(([kind, n]) => item(figure('ships', kind), word('ship', kind), n)),
      ...counted(regiments).map(([kind, n]) => item(figure('regiments', kind), word('regiment', kind), n)),
      ...techs.map((tech) => item(techPicture(tech), word('tech', tech)))),
    el('div', { className: 'goods-row' }, ...Object.entries(goods).map(([good, n]) => amount(good, n))),
  ];
}
