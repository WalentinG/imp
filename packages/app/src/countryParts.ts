// «Страны»: мелкие части — картинка действия, флаг, число областей в башне, кнопка действия.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { provincesHeld, type PoliticsState } from '@imp/rules/modules/politics';
import type { DiplomacyState } from '@imp/rules/modules/diplomacy';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import type { Tie } from './countryTies.ts';
import { powerName } from './words.ts';

/** Картинки `art/countries/<имя>.webp`; имена — имена приказов. */
export const SIGNS = ['aid', 'ally', 'colony', 'consulate', 'embassy', 'join', 'pact', 'peace', 'war'] as const;
export type Sign = (typeof SIGNS)[number];

/** Всё, что нужно частям экрана. */
export interface Scene {
  readonly seen: Game;
  readonly me: PowerId;
  readonly draft: Draft;
  readonly state: DiplomacyState;
  readonly politics: PoliticsState;
  readonly ties: readonly Tie[];
  /** События прошлого хода: из них торговля с игроком. */
  readonly events?: readonly GameEvent[];
  color(id: string): string;
  /** Открыть страну. */
  go(id: string): void;
  set(draft: Draft): void;
  /** Сказать под кнопками, почему нельзя. */
  say(text: string): void;
}

export const sign = (name: Sign): HTMLElement => el('img', { className: 'sign', src: `art/countries/${name}.webp`, alt: '' });

/** Флаги `art/flags/<страна>.svg`. У племён флагов не было: у них вымпел краской с карты. */
export const FLAGS = ['alba', 'bern', 'corsica', 'denmark', 'england', 'flanders', 'france', 'genoa', 'holland', 'portugal', 'spain', 'sweden'] as const;

export function flag(scene: Scene, id: string): HTMLElement {
  if ((FLAGS as readonly string[]).includes(id)) return el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' });
  const node = el('i', { className: 'flag pennant', ariaHidden: 'true' });
  node.style.background = scene.color(id);
  return node;
}

export const lands = ({ seen, politics }: Scene, id: string): HTMLElement => {
  const n = provincesHeld(seen.state.settings, politics, id);
  return el('span', { className: 'lands', role: 'img', title: `области: ${n}`, ariaLabel: `области: ${n}` }, el('b', { textContent: String(n) }));
};

/** Строка «знак — страны»: с кем воюет, с кем в союзе. Касание страны открывает её. */
export function row(scene: Scene, name: Sign, label: string, ids: readonly string[]): HTMLElement | null {
  if (!ids.length) return null;
  const head = el('span', { role: 'img', title: label, ariaLabel: label }, sign(name));
  return el('div', { className: 'tied' }, head, el('div', {}, ...ids.map((id) => el('button', { type: 'button', onclick: () => scene.go(id) }, flag(scene, id), el('b', { textContent: powerName(id) }), lands(scene, id)))));
}

export interface Deed {
  readonly sign: Sign;
  readonly label: string;
  /** Мелкая строка под именем: цена, «есть», «предлагают». */
  readonly sub?: string;
  /** Приказ уже в черновике: касание его снимет. */
  readonly on?: boolean;
  /** Почему нельзя; кнопка бледная, а касание говорит причину. */
  readonly why?: string | null;
  /** Уже есть: картинка яркая, нажимать нечего. */
  readonly done?: boolean;
  readonly danger?: boolean;
  go(): void;
}

export function deed(scene: Scene, { sign: name, label, sub, on = false, why = null, done = false, danger = false, go }: Deed): HTMLButtonElement {
  const shut = !on && (done || !!why);
  const b = el('button', { type: 'button', className: ['deed', on && 'on', shut && !done && 'shut', danger && 'ask'].filter(Boolean).join(' '), onclick: () => (shut ? scene.say(why ?? '') : go()) },
    sign(name), el('b', { textContent: label }), sub !== undefined && el('small', { textContent: sub }));
  if (on) b.ariaPressed = 'true';
  if (shut) b.ariaDisabled = 'true';
  if (why && !done) b.title = why;
  return b;
}
