// Мелочи экрана «Наука»: сцена, картинка в рамке, флажки знающих держав, цена с выгодой, кнопки «Подробнее» и «Цель», ряд наук со стрелками. Вид — science.css.
import type { Game, PowerId } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import type { TechPrice } from '@imp/rules/modules/technology';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { titled } from './economyParts.ts';
import { powerName } from './names.ts';
import type { Project } from './scienceSum.ts';
import { named } from './shellParts.ts';
import { techPicture } from './techFace.ts';
import { word } from './words.ts';

export type TechState = 'known' | 'going' | 'open' | 'shut';

/** Всё, что знают части экрана о партии, и куда отдать касание. */
export interface ScienceScene {
  readonly seen: Game;
  readonly me: PowerId;
  readonly draft: Draft;
  readonly goal: TechId | null;
  readonly auto: boolean;
  /** Есть ли в партии Новый Свет: от этого зависит, что науке нужно прежде. */
  readonly overseas: boolean;
  readonly known: readonly TechId[];
  state(id: TechId): TechState;
  /** В каком году изучена своей державой; известна с начала партии — `null`. */
  year(id: TechId): number | null;
  /** Цена для своей державы: старая, новая, кто знает и из чего скидка. */
  price(id: TechId): TechPrice;
  /** Числа проекта при вкладе `money` за ход. */
  project(id: TechId, money: number): Project;
  /** Вклад за ход; `null` — снять проект. При «Авто» выключает его. */
  put(id: TechId, money: number | null): void;
  /** Сделать целью или снять цель. */
  aim(id: TechId): void;
  /** Окно науки. */
  look(id: TechId): void;
  /** Летопись изученных наук. */
  annals(): void;
}

export const nameOf = (id: TechId): string => titled(word('tech', id));

/** Причина отказа без кодов наук и товаров. */
export const plain = (reason: string): string => titled(reason.replace(/для [a-z][A-Za-z]* /, '').replace(/[a-z][A-Za-z]*/g, (code) => word('good', word('tech', code))).replace('проектов больше, чем мест', 'все места заняты'));

/** Кто науку уже изучил: флажки, как в оригинале. Никто — `null`. */
export function flags(scene: ScienceScene, id: TechId): HTMLElement | null {
  const who = scene.price(id).knowers;
  if (!who.length) return null;
  const node = named(el('span', { className: 'sci-flags' }, ...who.map((p) => el('img', { src: `art/flags/${p}.svg`, alt: '' }))), `Уже знают: ${who.map(powerName).join(', ')}`);
  node.role = 'img';
  return node;
}

/** «200 120»: старая цена мелко и зачёркнута, новая крупно. Скидки нет или наука уже своя — одна полная. */
export function price(scene: ScienceScene, id: TechId): HTMLElement {
  const { full, price: now, less } = scene.price(id);
  const cheap = less > 0 && scene.state(id) !== 'known';
  return named(el('span', { className: 'sci-price' }, cheap && el('s', { textContent: String(full) }), el('b', { textContent: String(cheap ? now : full) })), cheap ? `Цена ${now} вместо ${full}` : `Цена ${full}`);
}

/** «−40%»; скидки нет или наука уже своя — ничего. */
export const lessSign = (scene: ScienceScene, id: TechId): HTMLElement | false =>
  scene.state(id) !== 'known' && scene.price(id).less > 0 && el('small', { textContent: `−${scene.price(id).less}%` });

/** Цена, флажки знающих и скидка. */
export const cost = (scene: ScienceScene, id: TechId): HTMLElement =>
  el('span', { className: 'sci-cost' }, price(scene, id), el('span', { className: 'sci-less' }, flags(scene, id), lessSign(scene, id)));

export function lens(scene: ScienceScene, id: TechId): HTMLElement {
  const b = named(button('', () => scene.look(id), 'sci-lens'), `Подробнее: ${nameOf(id)}`);
  b.append(el('img', { src: 'art/science/lens.svg', alt: '' }));
  return b;
}

export function goalFlag(scene: ScienceScene, id: TechId): HTMLElement {
  const on = id === scene.goal;
  const b = named(button('⚑', () => scene.aim(id), on ? 'sci-aim on' : 'sci-aim'), `${on ? 'Снять цель' : 'Сделать целью'}: ${nameOf(id)}`);
  b.ariaPressed = String(on);
  return b;
}

const SAID: Readonly<Record<TechState, string>> = { known: 'изучена', going: 'изучается', open: 'можно изучать', shut: 'закрыта' };

/** Наука одной картинкой; касание открывает её окно. `step` — шаг пути к цели, без цифры уровня. */
export function techCoin(scene: ScienceScene, id: TechId, step = false): HTMLElement {
  const state = scene.state(id);
  const b = named(button('', () => scene.look(id), `sci-coin ${state}${id === scene.goal ? ' goal' : ''}`), `${nameOf(id)} — ${SAID[state]}`);
  b.append(techPicture(id, step));
  return b;
}
