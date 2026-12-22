// Общее у «Завода» и найма: склад на синем полотне, слева работники и труд, справа еда и перевозка. На телефоне свитков нет — те же поля встают над содержимым листа.
import { el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { showStock, type Land } from './economyBar.ts';
import type { Scene } from './economyParts.ts';
import { provisions, workforce } from './economySides.ts';
import { isPc } from './fit.ts';
import type { Party } from './party.ts';
import { quickSale } from './quickSale.ts';
import { saleChip } from './saleButtons.ts';
import type { ShellParts } from './shell.ts';
import { arrived, workerFor, type Worker } from './supply.ts';

/** Куда ведёт «Хозяйство»; даёт `gameScreen.ts`. */
export interface EconomyActions {
  draft(next: Draft): void;
  market(): void;
  land(worker: Worker): void;
  food(): void;
  haul(): void;
}

/** Содержимое одного раздела: всё, кроме имени экрана и самих разделов. */
export type PageParts = Omit<ShellParts, 'title' | 'sections'>;

export interface EconomyFrame {
  /** Партия глазами игрока для содержимого листа. */
  scene(party: Party): Scene;
  /** Полотно, свитки и лист вокруг содержимого `inside`. */
  around(scene: Scene, party: Party, inside: HTMLElement): PageParts;
}

export function economyFrame(actions: EconomyActions): EconomyFrame {
  const stock = el('div', { className: 'stock' });
  const work = workforce();
  const food = el('div', { className: 'sidebox' });
  return {
    scene(party) {
      const { me, draft, events } = party;
      const seen = seenOf(party);
      const land: Land = { worker: (good) => workerFor(seen, me, good), came: arrived(events, me), go: (good) => { const who = land.worker(good); if (who) actions.land(who); } };
      const scene: Scene = {
        seen, me, draft, set: actions.draft,
        preview: (next) => (showStock(stock, scene, next, saleChip(quickSale(seen, next, me).total, actions.market), land), work.show(scene, next)),
      };
      return scene;
    },
    around(scene, { events, me, draft }, inside) {
      work.dead(events, me);
      scene.preview(draft);
      fill(food, provisions(scene, events, { food: actions.food, haul: actions.haul }));
      return isPc()
        ? { top: stock, left: [work.root], right: [food], page: el('div', { className: 'eco' }, inside) }
        : { top: stock, page: el('div', { className: 'eco' }, work.root, food, inside) };
    },
  };
}
