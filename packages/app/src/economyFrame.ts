// Общее у пяти разделов «Хозяйства»: товары на синем полотне, рабочие на левом свитке, еда и перевозка на правом, таблички «Приказ хода» и «Выйдет». Раздел говорит только, что положить на полотно (`Look`).
// На телефоне свитков и табличек нет: рабочие, еда и перевозка стоят строками под содержимым листа.
import type { Good, WorkerLevel } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { showCloth, type Cloth, type Sources } from './economyBar.ts';
import type { Scene } from './economyParts.ts';
import { crewSide, storesSide } from './economySides.ts';
import { freeLabor, madeTag, orderTag } from './economyTags.ts';
import { isPc } from './fit.ts';
import type { HireSection } from './hirePage.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { quickSale } from './quickSale.ts';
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

/** Вид раздела. По умолчанию — как в найме: изделия, лошади, бумага и деньги, ничего не подсвечено. */
export interface Look extends Partial<Cloth> {
  /** Рабочий, которого смотрят в «Рабочих»: подсвечен на левом свитке. */
  readonly man?: string | undefined;
}

export interface EconomyFrame {
  /** Партия глазами игрока для содержимого листа. */
  scene(party: Party): Scene;
  /** Полотно, свитки, таблички и лист вокруг содержимого `inside`. Своё (`rightTag`, `hot`, `brief`) раздел пишет поверх. */
  around(scene: Scene, party: Party, inside: HTMLElement, look?: Look): PageParts;
  /** Кого попросили показать в разделе найма: коснулись рабочего на свитке или лица на «Приказе хода». Ответ один раз. */
  asked(section: HireSection): string | undefined;
}

export type EconomySection = 'Мастерские' | HireSection;

export function economyFrame(actions: EconomyActions, go: (section: EconomySection) => void): EconomyFrame {
  const stock = el('div', { className: 'stock' });
  const [orders, made] = [el('div', { className: 'ec-tag' }), el('div', { className: 'ec-tag' })];
  let look: Look = {};
  let want: readonly [HireSection, string] | null = null;
  const open = (section: HireSection, of: string): void => ((want = [section, of]), go(section));
  return {
    scene(party) {
      const { me, draft, events } = party;
      const seen = seenOf(party);
      // Дороги карты за показ не меняются, а полотно перерисовывают, пока ведут по шкале.
      const givers = new Map<Good, Worker | null>();
      const giver = (good: Good): Worker | null => {
        if (!givers.has(good)) givers.set(good, workerFor(seen, me, good));
        return givers.get(good)!;
      };
      const sources: Omit<Sources, 'sale'> = { worker: giver, came: arrived(events, me), land: actions.land, plant: () => go('Мастерские'), market: actions.market };
      const scene: Scene = {
        seen, me, draft, set: actions.draft,
        preview(next) {
          showCloth(stock, scene, next, { shelf: look.shelf ?? 'made', price: look.price ?? {} }, { ...sources, sale: quickSale(seen, next, me).total });
          fill(orders, ...orderTag(scene, next, open));
          fill(made, ...madeTag(scene, next));
        },
      };
      return scene;
    },
    around(scene, { events, draft }, inside, now = {}) {
      look = now;
      scene.preview(draft);
      const crew = crewSide(scene, events, look.man, (level: WorkerLevel) => open('Рабочие', level));
      const stores = storesSide(scene, events, { food: actions.food, haul: actions.haul });
      const { free } = freeLabor(scene, draft);
      const said = String(free).replace('-', '−');
      return {
        top: stock, hot: `Свободного труда: ${said}`, brief: el('span', { className: 'ec-brief' }, icon('work'), said),
        ...(isPc()
          ? { left: [crew], right: [stores], leftTag: [orders], rightTag: [made], page: el('div', { className: 'eco' }, inside) }
          : { page: el('div', { className: 'eco' }, inside, stores, crew) }),
      };
    },
    asked(section) {
      const of = want?.[0] === section ? want[1] : undefined;
      if (of) want = null;
      return of;
    },
  };
}
