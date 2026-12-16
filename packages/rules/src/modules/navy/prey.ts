// Груз державы под угрозой (Щ34, Щ35) и как из него ловят (Щ38, Щ39). Кто охотится — intercept.ts.

import type { GameEvent, PowerId } from '../../core/index.ts';
import type { CellId } from '../../board/index.ts';
import { GOODS, type Bundle, type Good } from '../../content/index.ts';
import { tradeCargo } from '../trade/api.ts';
import { cargoOf } from '../transport/api.ts';
import type { Caught } from './api.ts';

/** Груз одного товара у одного порта: перевозка — у порта отправления, торговля — у столицы. `left` убывает, когда ловят. */
export interface Lot {
  readonly kind: Caught['kind'];
  readonly port: CellId;
  readonly good: Good;
  left: number;
}

/** Щ35: всё, что держава везёт по воде в этот ход; `powers` — державы партии, `capital` — её столица. */
export function lotsOf(events: readonly GameEvent[], powers: readonly PowerId[], power: PowerId, capital: CellId): Lot[] {
  const lots = (kind: Lot['kind'], port: CellId, goods: Bundle): Lot[] => GOODS.filter((good) => goods[good]).map((good) => ({ kind, port, good, left: goods[good]! }));
  return [...cargoOf(events, power).flatMap(({ port, goods }) => lots('transport', port, goods)), ...lots('trade', capital, tradeCargo(events, powers, power))];
}

/** Один улов: `n` единиц по кругу между товарами, сначала перевозка, потом торговля (Щ39); первые `room` — добыча, остальное потоплено (Щ38). */
export function take(lots: readonly Lot[], n: number, room: number): { lot: Lot; prize: boolean }[] {
  const taken: { lot: Lot; prize: boolean }[] = [];
  for (const kind of ['transport', 'trade'] as const)
    for (let moved = true; moved && taken.length < n; ) {
      moved = false;
      for (const good of GOODS) {
        const lot = taken.length < n && lots.find((l) => l.kind === kind && l.good === good && l.left > 0);
        if (!lot) continue;
        lot.left--;
        taken.push({ lot, prize: taken.length < room });
        moved = true;
      }
    }
  return taken;
}
