// Отклик кнопок: под пальцем кнопка уходит вниз (`:active`, shell.css), а отпущенная — всплывает. Всплывает отсюда, а не стилем:
// касание перерисовывает экран, нажатой кнопки уже нет, и всплыть должна новая на её месте.
import { keyOf } from './dom.ts';

/** Кнопки-вещи, которые продавливаются; строки, плитки и рисунки на листах — нет. */
const PRESSED = '.sh-coin,.step,.sh-gold,.sh-label,.sh-step,.sh-sign,.tool,.dock button';
const SUNK: Keyframe = { translate: '0 2px', scale: '.92', filter: 'brightness(.8)' };

/** Один слушатель на всю партию. */
export function watchPress(game: HTMLElement): void {
  let hit: { node: HTMLElement; key: string; home: Element } | null = null;
  game.addEventListener('click', (event) => {
    const node = (event.target as Element).closest<HTMLElement>(PRESSED);
    hit = node && { node, key: keyOf(node), home: node.closest('.shell') ?? game };
  }, true);
  game.addEventListener('click', () => {
    if (!hit) return;
    const { node, key, home } = hit;
    const now = node.isConnected ? node : [...home.querySelectorAll<HTMLElement>(PRESSED)].find((other) => keyOf(other) === key);
    now?.animate([SUNK, {}], { duration: 180, easing: 'cubic-bezier(.3,1.6,.6,1)' });
  });
  // Safari на iPhone включает `:active`, только если касание кто-то слушает.
  game.addEventListener('touchstart', () => {}, { passive: true });
}
