// «Страны», раздел «Власть»: гонка к победе и карта обоих Светов. Пока заготовка — показывает `standingView` из итога хода. Вид — power.css.
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import type { Party } from './party.ts';
import type { ShellParts } from './shell.ts';
import { standingView } from './standingView.ts';

export function powerPage(party: Party): Omit<ShellParts, 'title' | 'sections'> {
  return {
    page: el('div', { className: 'power eco' }, standingView(party, seenOf(party))),
    help: ['Побеждает тот, кто первым возьмёт нужное число областей Старого Света.', 'Квадрат на карте — одна такая область.'],
  };
}
