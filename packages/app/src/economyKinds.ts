// Кого нанимают на «Хозяйстве»: отряды, полки, корабли — в порядке показа, с наукой, которая их открывает. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { LINE, REGIMENTS, REGIMENT_KINDS, SHIPS, UNIT_KINDS, type ShipKind } from '@imp/rules/content';
import { TECHNOLOGY, merchantsOpen, railTerrain, regimentOpen, shipOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { EconomyOrder } from './economyOrders.ts';
import { techThat } from './techText.ts';
import type { WordGroup } from './words.ts';

export interface Kind {
  readonly of: string;
  /** Закрыт наукой: её имя. `null` — можно нанимать. */
  readonly tech: string | null;
  /** Польза словами или три числа с подписями. */
  readonly use: string | readonly (readonly [n: number, name: string])[];
  /** Иконка, пока картинки нет. */
  readonly spare: string;
}
export interface Group {
  readonly order: EconomyOrder;
  readonly art: 'units' | 'regiments' | 'ships';
  readonly words: WordGroup;
  kinds(seen: Game, me: PowerId): Kind[];
}

const science = (seen: Game): TechnologyState => seen.state.modules[TECHNOLOGY] as TechnologyState;
/** Имя науки, если закрыто; без имени — «наука». */
const shut = (open: boolean, opens: Parameters<typeof techThat>[0]): string | null => (open ? null : (techThat(opens) ?? 'наука'));

const USE = { builder: 'улучшает клетки', engineer: 'дороги, порты, форты', explorer: 'новые земли, руда', railBuilder: 'рельсы', merchant: 'покупает землю' };

const units: Group = {
  order: 'hire', art: 'units', words: 'unit',
  kinds: (seen, me) => UNIT_KINDS.map((of) => ({
    of, use: USE[of], spare: of,
    tech: of === 'merchant' ? shut(merchantsOpen(science(seen), me), (t) => !!t.merchants) : of === 'railBuilder' ? shut(railTerrain(science(seen), me).length > 0, (t) => !!t.rails) : null,
  })),
};

/** Сперва новейший открытый полк каждого рода войск (устаревший движок не нанимает), потом по одному следующему. */
const army: Group = {
  order: 'enlist', art: 'regiments', words: 'regiment',
  kinds(seen, me) {
    const arms = LINE.map((arm) => REGIMENT_KINDS.filter((kind) => REGIMENTS[kind].arm === arm));
    const open = (kind: (typeof REGIMENT_KINDS)[number]): boolean => regimentOpen(science(seen), me, kind);
    const kinds = [...arms.map((own) => own.filter(open).at(-1)), ...arms.map((own) => own[own.map(open).lastIndexOf(true) + 1])];
    return kinds.filter((of) => of !== undefined).map((of) => {
      const { fire, melee, speed, arm } = REGIMENTS[of];
      return { of, spare: `arm:${arm}`, tech: shut(open(of), (t) => t.regiment === of), use: [[fire, 'огонь'], [melee, 'удар'], [speed, 'ход']] as const };
    });
  },
};

/** По времени, а не по роду, как в `content`. */
export const FLEET = ['carrack', 'fluyte', 'sloop', 'galleon', 'trader', 'indiaman', 'frigate', 'shipOfTheLine', 'clipper', 'raider', 'steamship', 'ironclad'] as const satisfies readonly ShipKind[];
const fleet: Group = {
  order: 'build', art: 'ships', words: 'ship',
  kinds: (seen, me) => FLEET.map((of) => {
    const { fire, holds, speed } = SHIPS[of];
    return { of, spare: `ship:${SHIPS[of].class}`, tech: shut(shipOpen(science(seen), me, of), (t) => t.ship === of), use: [[fire, 'огонь'], [holds, 'трюмы'], [speed, 'ход']] as const };
  }),
};

export const GROUPS = { Отряды: units, Армия: army, Флот: fleet } as const;
export type GroupName = keyof typeof GROUPS;
