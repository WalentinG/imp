// Маленький помощник: элемент с полями и детьми.
type Child = Node | string | null | false;

const kept = (children: readonly Child[]): (Node | string)[] => children.filter((c): c is Node | string => c !== null && c !== false);

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kept(children));
  return node;
}

/** Заменить детей; `null` и `false` пропускаются. */
export function fill<T extends Element>(node: T, ...children: Child[]): T {
  node.replaceChildren(...kept(children));
  return node;
}

export const button = (text: string, onclick: () => void, className = ''): HTMLButtonElement => el('button', { type: 'button', textContent: text, onclick, className });

/** Латунная кнопка с рисунком `art/frame/<имя>.svg`; слово — в подсказке. */
export function brass(name: string, label: string, onclick: () => void, count = 0): HTMLButtonElement {
  return el('button', { type: 'button', className: `tool ${name}`, title: label, ariaLabel: label, onclick }, el('img', { src: `art/frame/${name}.svg`, alt: '' }), count > 0 && el('b', { textContent: String(count) }));
}

/** Узнать тот же элемент после перерисовки: имя без числа. */
export const keyOf = (node: Element): string => `${node.tagName} ${(node.ariaLabel ?? node.textContent ?? '').replace(/\d+/g, '')}`;
