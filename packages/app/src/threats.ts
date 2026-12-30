// Угрозы: на какие области игрока враг может напасть в конце этого хода — по суше из соседних областей (Ч1) и с кораблей, которые уже держат высадку (Щ42).
// Полки и форты видны всем (Ъ5), поэтому шанс устоять считает движок (`odds.ts`): враг бьёт всем, что может. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { borders } from '@imp/rules/board';
import type { RegimentKind, ShipKind } from '@imp/rules/content';
import { ARMY, fieldOf, limitsOf, isBroken, type ArmyState, type Marched, type Regiment } from '@imp/rules/modules/army';
import { CIVILIANS, fortOf, type CiviliansState } from '@imp/rules/modules/civilians';
import { alliedWith, atWar } from '@imp/rules/modules/diplomacy';
import { POLITICS, capitalOf, playing, rulerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, gunsOf, type TechnologyState } from '@imp/rules/modules/technology';
import { portsOf } from '@imp/rules/modules/transport';
import { regimentsWord } from './battleView.ts';
import { diplomacy } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import { forcesAt, type Point } from './forceOrders.ts';
import { landings, type Landing } from './landings.ts';
import { strongestRegiment } from './mapData.ts';
import { oddsOf } from './odds.ts';
import type { Party } from './party.ts';
import { provinceCell, provinceName } from './places.ts';
import { powerName } from './words.ts';

/** Рисунок города: своя столица державы, прочие — город; стены — по форту. */
export interface City {
  readonly kind: string;
  readonly fort: number;
}

export interface Threat {
  readonly foe: PowerId;
  readonly province: number;
  readonly name: string;
  /** Город области: туда ведёт касание. */
  readonly town: Point | undefined;
  /** Сколько целых полков врага стоит у границы. */
  readonly near: number;
  /** Корабли с высадкой у этой области. */
  readonly landing: Landing | null;
  /** Виды полков у границы и своих в городе, сильные впереди. */
  readonly army: readonly RegimentKind[];
  readonly guard: readonly RegimentKind[];
  readonly city: City;
  readonly regiment: RegimentKind | undefined;
  readonly ship: ShipKind | undefined;
  /** Свои целые полки там после приказов черновика и форт. */
  readonly ours: number;
  readonly fort: number;
  /** Шанс врага взять область, если он ударит всем, что может, 0–100. */
  readonly risk: number;
  /** Риск заметный: не меньше RISKY. */
  readonly falls: boolean;
}

/** Войны нет, но чужие полки пришли к границе в этот ход: напасть они могут не раньше, чем через ход (Ю2). */
export interface Arrival {
  readonly foe: PowerId;
  readonly province: number;
  readonly name: string;
  readonly town: Point | undefined;
  readonly near: number;
  readonly army: readonly RegimentKind[];
  readonly guard: readonly RegimentKind[];
  readonly city: City;
}

/** С такого шанса врага область под угрозой и с такого почти наверняка падёт. */
const [RISKY, DOOMED] = [15, 85];
/** Чем кончится удар, словом. */
export const fateWord = ({ risk }: Pick<Threat, 'risk'>): string => (risk >= DOOMED ? 'Не устоит' : risk >= RISKY ? 'Может пасть' : 'Устоит');

const CAPITALS: Readonly<Record<string, string>> = { Lisbon: 'portugal', Madrid: 'spain', London: 'england', Paris: 'france', Amsterdam: 'holland', Stockholm: 'sweden' };

export function cityOf({ board, state }: Game, province: number): City {
  const land = state.modules[CIVILIANS] as CiviliansState;
  const town = board.towns.find((t) => t.province === province);
  if (!town) return { kind: 'town', fort: 0 };
  return { kind: CAPITALS[town.name] ? `capital-${CAPITALS[town.name]}` : land.towns.includes(town.cell) ? 'town-up' : 'town', fort: fortOf(land, town.cell) };
}

/** Виды полков, сильнейшие первыми. */
export function kindsOf(regiments: readonly Regiment[]): RegimentKind[] {
  const rest = [...regiments];
  const out: RegimentKind[] = [];
  while (rest.length) out.push(rest.splice(rest.findIndex((r) => r.kind === strongestRegiment(rest)), 1)[0]!.kind);
  return out;
}

/** Свои целые полки области после приказов черновика. */
export function guardOf(seen: Game, { me, draft }: Party, province: number): Regiment[] {
  const { town, cells } = seen.board.provinces.get(province)!;
  return forcesAt(seen, me, seen.board.cells[town ?? cells[0]!]!, draft).regiments.filter((r) => !isBroken(r));
}

function scene(party: Party) {
  const { me } = party;
  const seen = seenOf(party);
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  return {
    seen,
    politics,
    mine: [...seen.board.provinces.keys()].filter((p) => rulerOf(politics, p) === me),
    rivals: playing(seen.board, seen.state.settings, politics).filter((p) => p !== me),
    fit: (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner !== me && !isBroken(r)),
  };
}

/** Сперва где риск выше, потом столица, потом где врагов больше. Союзники и малые страны не нападают (Ю4). */
export function threats(party: Party): Threat[] {
  const { me, draft } = party;
  const { seen, politics, mine, rivals, fit } = scene(party);
  const foes = rivals.filter((p) => atWar(diplomacy(seen), me, p));
  if (!foes.length) return [];
  const { board } = seen;
  const land = seen.state.modules[CIVILIANS] as CiviliansState;
  const guns = gunsOf(seen.state.modules[TECHNOLOGY] as TechnologyState, me);
  const moored = landings(party);
  const home = board.cells[capitalOf(politics, me)]?.province;
  const found = foes.flatMap((foe) => {
    const army = fit.filter((r) => r.owner === foe);
    const ports = new Set(portsOf(board, politics, land, foe).map((cell) => board.cells[cell]!.province));
    return mine.flatMap((province): (Threat & { size: number })[] => {
      const near = army.filter((r) => borders(board, r.province, province));
      const landing = moored.find((l) => l.foe === foe && l.province === province) ?? null;
      if (!near.length && !landing) return [];
      // Худший случай: на корабли садятся сильнейшие из тех, кто стоит в портах (Щ43, Щ44).
      const pool = landing ? army.filter((r) => !near.includes(r) && ports.has(r.province)) : [];
      const aboard: Regiment[] = [];
      while (landing && aboard.length < landing.room && aboard.length < pool.length) {
        const rest = pool.filter((r) => !aboard.includes(r));
        aboard.push(rest.find((r) => r.kind === strongestRegiment(rest))!);
      }
      const attackers = [...near, ...aboard];
      const { town, cells } = board.provinces.get(province)!;
      const ours = forcesAt(seen, me, board.cells[town ?? cells[0]!]!, draft).regiments;
      const fort = town === null ? 0 : fortOf(land, town);
      const risk = attackers.length ? oddsOf(attackers, ours, fort, guns, undefined, { ...fieldOf(board, province, attackers), limits: limitsOf(seen.state.modules[TECHNOLOGY] as TechnologyState, foe, me) }).chance : 0;
      return [{
        foe,
        province,
        name: provinceName(seen, me, province),
        town: provinceCell(seen, me, province),
        near: near.length,
        landing,
        army: kindsOf(near),
        guard: kindsOf(guardOf(seen, party, province)),
        city: cityOf(seen, province),
        regiment: strongestRegiment(near),
        ship: landing?.kind,
        ours: ours.filter((r) => !isBroken(r)).length,
        fort,
        risk,
        falls: risk >= RISKY,
        size: attackers.length,
      }];
    });
  });
  return found.sort((a, b) => b.risk - a.risk || Number(b.province === home) - Number(a.province === home) || b.size - a.size).map(({ size: _, ...threat }) => threat);
}

/** Чужие полки, которые в этот ход подошли к границе без войны; союзники не в счёт. */
export function arrivals(party: Party): Arrival[] {
  const { me, events } = party;
  const { seen, mine, rivals, fit } = scene(party);
  const ties = diplomacy(seen);
  const came = new Set(events.filter((e) => e.type === 'army/marched').flatMap((e) => (e.data as Marched).regiments));
  return rivals.filter((p) => !atWar(ties, me, p) && !alliedWith(ties, me, p)).flatMap((foe) => {
    const fresh = fit.filter((r) => r.owner === foe && came.has(r.id));
    return mine.flatMap((province): Arrival[] => {
      const near = fresh.filter((r) => borders(seen.board, r.province, province));
      return near.length ? [{ foe, province, name: provinceName(seen, me, province), town: provinceCell(seen, me, province), near: near.length, army: kindsOf(near), guard: kindsOf(guardOf(seen, party, province)), city: cityOf(seen, province) }] : [];
    });
  });
}

/** «Испания: у границы 3 полка, с моря до 6». */
export const threatForce = ({ foe, near, landing }: Pick<Threat, 'foe' | 'near' | 'landing'>): string =>
  `${powerName(foe)}: ${[near && `у границы ${regimentsWord(near)}`, landing && `с моря до ${landing.room}${near ? '' : ' полков'}`].filter(Boolean).join(', ')}`;
