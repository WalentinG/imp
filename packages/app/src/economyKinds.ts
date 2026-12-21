// Кого нанимают на «Хозяйстве»: отряды, полки, корабли — в порядке показа, с родом, свойствами и наукой, которая их открывает. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { LINE, REGIMENTS, REGIMENT_KINDS, SHIPS, UNIT_KINDS, type RegimentSpec, type ShipKind, type ShipSpec } from '@imp/rules/content';
import { TECHNOLOGY, merchantsOpen, railTerrain, regimentOpen, shipOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { EconomyOrder } from './economyOrders.ts';
import { techThat } from './techText.ts';
import { word, type WordGroup } from './words.ts';

export interface Kind {
  readonly of: string;
  /** Закрыт наукой: её имя. `null` — можно нанимать. */
  readonly tech: string | null;
  /** Кто это: род полка или корабля, дело отряда. */
  readonly role: string;
  /** Свойства числами для полосок; у отрядов их нет. */
  readonly stats: readonly Stat[];
  /** Иконка, пока картинки нет. */
  readonly spare: string;
}
/** Свойство: число, имя и наибольшее у всех видов группы — длина полоски. */
export type Stat = readonly [n: number, name: string, max: number];
const most = <T>(specs: Readonly<Record<string, T>>, get: (spec: T) => number): number => Math.max(...Object.values(specs).map(get));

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
    of, role: USE[of], stats: [], spare: of,
    tech: of === 'merchant' ? shut(merchantsOpen(science(seen), me), (t) => !!t.merchants) : of === 'railBuilder' ? shut(railTerrain(science(seen), me).length > 0, (t) => !!t.rails) : null,
  })),
};

/** Один вид на род: новейший открытый (устаревший движок не нанимает), а не открыт ни один — самый старый, оттиском. Следующие виды не видны, пока их не откроют. */
function onePer<T>(types: readonly (readonly T[])[], open: (kind: T) => boolean): T[] {
  return types.filter((own) => own.length).map((own) => own.filter(open).at(-1) ?? own[0]!);
}

type Regiment = (typeof REGIMENT_KINDS)[number];
/** Эпоха полка: в каждой эпохе один полк лёгкой пехоты, и он в `content` стоит её первым. */
const eraOf = (kind: Regiment): number => REGIMENT_KINDS.slice(0, REGIMENT_KINDS.indexOf(kind) + 1).filter((k) => REGIMENTS[k].arm === 'lightInfantry').length;

const army: Group = {
  order: 'enlist', art: 'regiments', words: 'regiment',
  kinds(seen, me) {
    const open = (kind: Regiment): boolean => regimentOpen(science(seen), me, kind);
    // Род, где не открыто ничего, виден, только если его первый полк не из будущей эпохи.
    const now = Math.max(0, ...REGIMENT_KINDS.filter(open).map(eraOf));
    const arms = LINE.map((arm) => REGIMENT_KINDS.filter((kind) => REGIMENTS[kind].arm === arm)).filter((own) => own.some(open) || eraOf(own[0]!) <= now);
    return onePer(arms, open).map((of) => {
      const { arm } = REGIMENTS[of];
      return { of, spare: `arm:${arm}`, role: word('arm', arm), tech: shut(open(of), (t) => t.regiment === of), stats: REGIMENT_STATS.map(([name, get]) => [get(REGIMENTS[of]), name, most(REGIMENTS, get)] as const) };
    });
  },
};

const REGIMENT_STATS: readonly (readonly [string, (spec: RegimentSpec) => number])[] = [['огонь', (r) => r.fire], ['удар', (r) => r.melee], ['дальность', (r) => r.range], ['броня', (r) => r.armor], ['ход', (r) => r.speed]];
const SHIP_STATS: readonly (readonly [string, (spec: ShipSpec) => number])[] = [['огонь', (s) => s.fire], ['дальность', (s) => s.range], ['корпус', (s) => s.hull], ['трюмы', (s) => s.holds], ['ход', (s) => s.speed]];

/** Четыре линии верфи, в каждой эпохе по кораблю, — как в оригинале четыре корабля эпохи. В линии от старого к новому. */
const LINES = [['carrack', 'trader', 'clipper'], ['fluyte', 'indiaman', 'steamship'], ['sloop', 'frigate', 'raider'], ['galleon', 'shipOfTheLine', 'ironclad']] as const satisfies readonly (readonly ShipKind[])[];
/** По времени: эпоха за эпохой. */
export const FLEET = [0, 1, 2].flatMap((era) => LINES.map((line) => line[era]!));
const CLASS = { merchant: 'торговый корабль', fast: 'быстрый корабль', battle: 'боевой корабль' } as const;
const fleet: Group = {
  order: 'build', art: 'ships', words: 'ship',
  kinds(seen, me) {
    const open = (of: ShipKind): boolean => shipOpen(science(seen), me, of);
    return onePer(LINES, open).map((of) => ({
      of, spare: `ship:${SHIPS[of].class}`, role: CLASS[SHIPS[of].class], tech: shut(open(of), (t) => t.ship === of),
      stats: SHIP_STATS.map(([name, get]) => [get(SHIPS[of]), name, most(SHIPS, get)] as const),
    }));
  },
};

export const GROUPS = { Отряды: units, Армия: army, Флот: fleet } as const;
export type GroupName = keyof typeof GROUPS;
