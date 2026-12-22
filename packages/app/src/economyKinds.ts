// Кого нанимают на «Хозяйстве»: отряды, полки, корабли — в порядке показа, с родом, свойствами и наукой, которая их открывает. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { LINE, REGIMENTS, REGIMENT_KINDS, SHIPS, UNIT_KINDS, type Arm, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { TECHNOLOGY, merchantsOpen, railTerrain, regimentOpen, shipOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { EconomyOrder } from './economyOrders.ts';
import { techThat } from './techText.ts';

export interface Kind {
  /** Род: он не меняется, когда наука открывает новый вид. У полка — род войск, у корабля — линия верфи, у отряда — он сам. */
  readonly id: string;
  /** Новейший открытый вид рода. */
  readonly of: string;
  /** Закрыт наукой: её имя. `null` — можно нанимать. */
  readonly tech: string | null;
}

export interface Group {
  readonly order: EconomyOrder;
  readonly art: 'units' | 'regiments' | 'ships';
  kinds(seen: Game, me: PowerId): Kind[];
}

const science = (seen: Game): TechnologyState => seen.state.modules[TECHNOLOGY] as TechnologyState;
/** Имя науки, если закрыто; без имени — «наука». */
export const shut = (open: boolean, opens: Parameters<typeof techThat>[0]): string | null => (open ? null : (techThat(opens) ?? 'наука'));

/** Один вид на род: новейший открытый (устаревший движок не нанимает), а не открыт ни один — самый старый, закрытым. Следующие виды не видны, пока их не откроют. */
const now = <T>(own: readonly T[], open: (kind: T) => boolean): T => own.filter(open).at(-1) ?? own[0]!;

const units: Group = {
  order: 'hire', art: 'units',
  kinds: (seen, me) => UNIT_KINDS.map((of) => ({
    id: of, of,
    tech: of === 'merchant' ? shut(merchantsOpen(science(seen), me), (t) => !!t.merchants) : of === 'railBuilder' ? shut(railTerrain(science(seen), me).length > 0, (t) => !!t.rails) : null,
  })),
};

/** Виды рода от старого к новому. */
export const armKinds = (arm: Arm): RegimentKind[] => REGIMENT_KINDS.filter((kind) => REGIMENTS[kind].arm === arm);
/** Эпоха полка, 1–4: в каждой эпохе один полк лёгкой пехоты, и он в `content` стоит её первым. */
export const eraOf = (kind: RegimentKind): number => REGIMENT_KINDS.slice(0, REGIMENT_KINDS.indexOf(kind) + 1).filter((k) => REGIMENTS[k].arm === 'lightInfantry').length;
/** До какой эпохи дошёл игрок: по его новейшему полку. */
export const eraNow = (seen: Game, me: PowerId): number => Math.max(1, ...REGIMENT_KINDS.filter((kind) => regimentOpen(science(seen), me, kind)).map(eraOf));

const army: Group = {
  order: 'enlist', art: 'regiments',
  kinds(seen, me) {
    const open = (kind: RegimentKind): boolean => regimentOpen(science(seen), me, kind);
    return LINE.map((arm) => {
      const of = now(armKinds(arm), open);
      return { id: arm, of, tech: shut(open(of), (t) => t.regiment === of) };
    });
  },
};

/** Четыре линии верфи, в каждой эпохе по кораблю, — как в оригинале четыре корабля эпохи. В линии от старого к новому. */
export const HULLS = {
  lightTrader: ['carrack', 'trader', 'clipper'], bigTrader: ['fluyte', 'indiaman', 'steamship'], fast: ['sloop', 'frigate', 'raider'], battle: ['galleon', 'shipOfTheLine', 'ironclad'],
} as const satisfies Readonly<Record<string, readonly ShipKind[]>>;
export type Hull = keyof typeof HULLS;
export const HULL_IDS = Object.keys(HULLS) as Hull[];
export const hullOf = (kind: ShipKind): Hull => HULL_IDS.find((id) => (HULLS[id] as readonly ShipKind[]).includes(kind))!;
/** По времени: эпоха за эпохой. */
export const FLEET: readonly ShipKind[] = [0, 1, 2].flatMap((era) => HULL_IDS.map((id) => HULLS[id][era]!));

const fleet: Group = {
  order: 'build', art: 'ships',
  kinds(seen, me) {
    const open = (of: ShipKind): boolean => shipOpen(science(seen), me, of);
    return HULL_IDS.map((id) => {
      const of = now<ShipKind>(HULLS[id], open);
      return { id, of, tech: shut(open(of), (t) => t.ship === of) };
    });
  },
};

export const GROUPS = { Отряды: units, Армия: army, Флот: fleet } as const;
export type GroupName = keyof typeof GROUPS;

/** Свойства полка и корабля: имя и число. */
export type Stats = readonly (readonly [name: string, n: number])[];
export const regimentStats = (of: RegimentKind): Stats => (({ fire, melee, range, armor, speed }) => [['огонь', fire], ['удар', melee], ['дальность', range], ['броня', armor], ['ход', speed]] as const)(REGIMENTS[of]);
export const shipStats = (of: ShipKind): Stats => (({ fire, range, hull, holds, speed }) => [['огонь', fire], ['дальность', range], ['корпус', hull], ['трюмы', holds], ['ход', speed]] as const)(SHIPS[of]);
