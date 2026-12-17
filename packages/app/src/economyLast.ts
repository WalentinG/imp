// «Хозяйство»: прошлый ход одной строкой, по нажатию — что привезли по суше и по воде и что потеряно.
import type { Bundle } from '@imp/rules/content';
import type { Shipment } from '@imp/rules/modules/transport';
import { el, fill } from './dom.ts';
import { amounts } from './economyCards.ts';
import type { Party } from './party.ts';

const count = (...bundles: Bundle[]): number => bundles.flatMap((b) => Object.values(b)).reduce((sum, n) => sum + n, 0);

/** Узел один на партию, чтобы открытые подробности не закрывались от каждого «+». */
export function lastTurn(): { root: HTMLElement; show(party: Party): void } {
  const root = el('details', { className: 'elast' });
  const row = (name: string, bundle: Bundle): HTMLElement => el('p', { className: 'flow' }, el('span', { textContent: name }), ...(count(bundle) ? amounts(bundle) : ['ничего']));

  function show({ events, me }: Party): void {
    const shipped = events.map((e) => (e.type === 'transport/shipped' ? (e.data as Shipment) : null)).find((s) => s?.power === me);
    root.hidden = !shipped;
    if (!shipped) return;
    const lost = count(shipped.lost);
    fill(root,
      el('summary', {}, `Прошлый ход: привезли ${count(shipped.byLand, shipped.byWater)}`, lost > 0 && el('b', { className: 'bad', textContent: ` · потеряно ${lost}` })),
      el('div', {}, row('По суше', shipped.byLand), row(`По воде, трюмов занято ${shipped.holdsUsed}`, shipped.byWater), row('Потеряно', shipped.lost)));
  }
  return { root, show };
}
