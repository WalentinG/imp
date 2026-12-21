// Переход по значку «→ куда идёт» из карточки клетки: на открытой вкладке подсветить место этого товара (`data-good`).

/** Найти `[data-good=…]`, показать посередине и коротко подсветить; нет такого — ничего. */
export function spotlight(root: ParentNode, good: string): void {
  const node = root.querySelector<HTMLElement>(`[data-good="${good}"]`);
  if (!node) return;
  node.scrollIntoView({ block: 'center', behavior: 'smooth' });
  node.classList.remove('lit');
  void node.offsetWidth; // подсветка заново, если касаются второй раз
  node.classList.add('lit');
  setTimeout(() => node.classList.remove('lit'), 1800);
}
