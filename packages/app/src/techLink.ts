// Имя науки — ссылка: касание открывает «Науку» с её окном. Кнопка только просит событием, путь знает gameScreen.ts, поэтому экранам передавать ничего не надо. Вид — `sh-tech` в shell.css.
import { TECH_IDS, type TechId } from '@imp/rules/content';
import { button } from './dom.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

const ASK = 'imp-tech';

/** Наука по имени для игрока; нет такой — `undefined`. */
export const techNamed = (name: string): TechId | undefined => TECH_IDS.find((id) => word('tech', id) === name);

/** Кнопка вокруг `inside`; `name` — имя науки. Не наука — не нажимается. */
export function techLink(name: string, inside: readonly (Node | string)[], className = ''): HTMLElement {
  const id = techNamed(name);
  const link = button('', () => link.dispatchEvent(new CustomEvent(ASK, { bubbles: true, detail: id })), `sh-bare sh-tech ${className}`.trim());
  link.disabled = !id;
  link.append(...inside);
  named(link, 'Открыть в «Науке»');
  // Лента короткая, и имя уже под курсором; для чтения с экрана — целиком.
  link.ariaLabel = `${name}: открыть в «Науке»`;
  return link;
}

/** Слушать все ссылки под `root`. */
export const onTechLink = (root: HTMLElement, go: (id: TechId) => void): void =>
  root.addEventListener(ASK, (event) => go((event as CustomEvent<TechId>).detail));
