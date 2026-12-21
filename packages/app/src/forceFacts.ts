// Что показать о полке и корабле в карточке столицы и в «Книге»: свойства из таблиц движка, сила, предел потерь, что мешает улучшить. DOM здесь нет.
import type { Game, PowerId } from '@imp/rules';
import { REGIMENTS, REGIMENT_KINDS, SHIPS, SHIP_KINDS, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { breakingPoint, medalsOf, strengthOf, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { TECHNOLOGY, regimentOpen, shipOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { techThat } from './techText.ts';
import { word } from './words.ts';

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

/** Ш13, Ш14: сила, медали и с каких потерь полк разбит. */
export function regimentState({ losses, points }: Pick<Regiment, 'losses' | 'points'>): { strength: number; medals: number; losses: number; breaks: number } {
  const medals = medalsOf(points);
  return { strength: strengthOf(losses, medals), medals, losses, breaks: breakingPoint(medals) };
}

const science = (seen: Game): TechnologyState => seen.state.modules[TECHNOLOGY] as TechnologyState;

/** Ш12, Щ9: почему нет кнопки улучшения — следующий вид ещё закрыт (имя науки) или новее вида нет вовсе. */
export function regimentLock(seen: Game, me: PowerId, kind: RegimentKind): string {
  const next = REGIMENT_KINDS.find((k, i) => i > REGIMENT_KINDS.indexOf(kind) && REGIMENTS[k].arm === REGIMENTS[kind].arm && !regimentOpen(science(seen), me, k));
  const tech = next && techThat((t) => t.regiment === next);
  return next && tech ? `в ${word('regiment', next)}: нужна «${tech}»` : 'новее вида нет';
}
export function shipLock(seen: Game, me: PowerId, ship: Ship): string {
  if (ship.at !== undefined) return 'переоснастка — только в порту столицы';
  const next = SHIP_KINDS.find((k, i) => i > SHIP_KINDS.indexOf(ship.kind) && SHIPS[k].class === SHIPS[ship.kind].class && !shipOpen(science(seen), me, k));
  const tech = next && techThat((t) => t.ship === next);
  return next && tech ? `в ${word('ship', next)}: нужна «${tech}»` : 'новее вида нет';
}
