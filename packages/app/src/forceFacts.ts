// Свойства полка и корабля из таблиц движка — для «Найма». DOM здесь нет.
import { REGIMENTS, REGIMENT_KINDS, SHIPS, SHIP_KINDS, type RegimentKind, type ShipKind } from '@imp/rules/content';

/** Свойство: подпись, число и доля от лучшего в таблице — для шкалы. */
export interface Stat {
  readonly name: string;
  readonly n: number;
  readonly of: number;
}

const most = <T>(rows: readonly T[], pick: (row: T) => number): number => Math.max(1, ...rows.map(pick));
const REG = REGIMENT_KINDS.map((k) => REGIMENTS[k]);
const SHIP = SHIP_KINDS.map((k) => SHIPS[k]);
const REG_MAX = { fire: most(REG, (r) => r.fire), melee: most(REG, (r) => r.melee), range: most(REG, (r) => r.range), armor: most(REG, (r) => r.armor), speed: most(REG, (r) => r.speed) };

/** Пять свойств полка (раздел 2 свода): огонь, рукопашная, дальность, броня, ход; шкала — от лучшего полка таблицы. */
export function regimentStats(kind: RegimentKind): Stat[] {
  const r = REGIMENTS[kind];
  return [
    { name: 'огонь', n: r.fire, of: REG_MAX.fire }, { name: 'рукоп.', n: r.melee, of: REG_MAX.melee }, { name: 'дальн.', n: r.range, of: REG_MAX.range },
    { name: 'броня', n: r.armor, of: REG_MAX.armor }, { name: 'ход', n: r.speed, of: REG_MAX.speed },
  ];
}

/** Свойства корабля (раздел 2 свода флота): огонь, дальность, прочность корпуса, трюмы, ход. */
export function shipStats(kind: ShipKind): Stat[] {
  const s = SHIPS[kind];
  return [
    { name: 'огонь', n: s.fire, of: most(SHIP, (x) => x.fire) }, { name: 'дальн.', n: s.range, of: most(SHIP, (x) => x.range) }, { name: 'прочн.', n: s.hull, of: most(SHIP, (x) => x.hull) },
    { name: 'трюм', n: s.holds, of: most(SHIP, (x) => x.holds) }, { name: 'ход', n: s.speed, of: most(SHIP, (x) => x.speed) },
  ];
}
