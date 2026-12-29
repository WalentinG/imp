// Окно «Детали» на узком телефоне: у отряда — склад и работы, у полков и кораблей — книга строем (`forceWindow.ts`). На широком экране всё это в панели.
import { el, fill } from './dom.ts';

export interface UnitWindow {
  readonly root: HTMLElement;
  /** Заменить содержимое: войска перерисовывают его после каждого касания. */
  show(...body: (HTMLElement | null)[]): void;
  close(): void;
}

export function unitWindow(name: string, art: HTMLElement | null, className = ''): UnitWindow {
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'sh-x tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const body = el('div', { className: 'card ubody' });
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() },
    el('div', { className: `sheet sh-win uwin ${className}`, role: 'dialog', ariaModal: 'true', ariaLabel: name }, el('div', { className: 'uhead' }, art, el('h3', { textContent: name })), shut, body));
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return { root, show: (...nodes) => {
    fill(body, ...nodes);
    // Кнопку под курсором перерисовали — фокус остаётся в окне, и Esc его закрывает.
    if (root.isConnected && !root.contains(document.activeElement)) shut.focus();
  }, close };
}
