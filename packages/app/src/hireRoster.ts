// Ряд раздела найма: каждый род со своим видом, числами, словами и соперниками. Из него рисуют доску, портрет и сделку. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { REGIMENTS, WORKERS, WORKER_LEVELS, type Arm, type RegimentKind, type ShipKind, type UnitKind, type WorkerLevel } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { TECHNOLOGY, trainingOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { civilians } from './cellInfo.ts';
import type { ArtGroup } from './economyArt.ts';
import { GROUPS, eraNow, hullOf, regimentStats, shipStats, shut, type GroupName, type Hull, type Stats } from './economyKinds.ts';
import { industry, type Line } from './economyOrders.ts';
import { SEA, duel, eraFor } from './hireDuels.ts';
import { growth, type Growth } from './hireGrowth.ts';
import { ARM_TEXT, ARM_WHY, HULL_TEXT, UNIT_TEXT, WORKER_TEXT } from './hireTexts.ts';
import { word } from './words.ts';

export type HireSection = 'Рабочие' | GroupName;

/** Тот, кого показывают картинкой с именем рода: соперник или свой. `id` — его место в ряду раздела. */
export interface Face {
  readonly id: string;
  readonly art: ArtGroup;
  readonly of: string;
  readonly name: string;
  readonly kind: string;
  readonly stats: Stats;
}

/** Половина ответа «брать или нет»: соперники или значки и одна строка. */
export interface Side {
  readonly title: string;
  readonly mood: 'good' | 'bad' | 'calm';
  readonly faces: readonly Face[];
  readonly signs: readonly string[];
  readonly text: string;
}

export interface Recruit extends Face {
  readonly line: Line;
  readonly tech: string | null;
  /** Мелко под именем: вид и сколько таких уже есть. */
  readonly note: string;
  readonly lead: string;
  readonly up: Side;
  readonly down: Side;
  readonly pals: { readonly title: string; readonly ids: readonly string[]; readonly text: string };
  /** Во что растёт; есть только у полков, у них же и летопись. */
  readonly growth?: Growth;
}

const armFace = (of: RegimentKind): Face => ({ id: REGIMENTS[of].arm, art: 'regiments', of, name: word('arm', REGIMENTS[of].arm), kind: word('regiment', of), stats: regimentStats(of) });
const shipFace = (of: ShipKind): Face => ({ id: hullOf(of), art: 'ships', of, name: HULL_TEXT[hullOf(of)].name, kind: word('ship', of), stats: shipStats(of) });

/** «Гренадеры · у вас 3»; имя вида, равное имени рода, второй раз не пишем. */
const noted = ({ name, kind }: Face, have: number): string => [kind !== name && kind, have > 0 ? `у вас ${have}` : ''].filter(Boolean).join(' · ') || 'у вас пока нет';

function regiments(seen: Game, me: PowerId): Recruit[] {
  const era = eraNow(seen, me);
  const { regiments: own } = seen.state.modules[ARMY] as ArmyState;
  return GROUPS.Армия.kinds(seen, me).map(({ of, tech }) => {
    const kind = of as RegimentKind;
    const face = armFace(kind);
    const at = eraFor(kind, era);
    const { lead, pals, with: text } = ARM_TEXT[face.id as Arm];
    const [strong, weak] = ARM_WHY[face.id as Arm][at - 1]!;
    return {
      ...face, tech, lead, line: { order: 'enlist', of }, note: noted(face, own.filter((r) => r.owner === me && r.kind === of).length),
      // Бои считаются, только когда на род смотрят: на всю доску разом это полсекунды.
      get up(): Side { return { title: 'Силён против', mood: 'good', faces: duel(kind, at).beats.map(armFace), signs: [], text: strong }; },
      get down(): Side { return { title: 'Слаб против', mood: 'bad', faces: duel(kind, at).fears.map(armFace), signs: [], text: weak }; },
      pals: { title: 'С кем', ids: pals, text },
      growth: growth(kind, seen, me),
    };
  });
}

function ships(seen: Game, me: PowerId): Recruit[] {
  const { ships: own } = seen.state.modules[NAVY] as NavyState;
  return GROUPS.Флот.kinds(seen, me).map(({ of, tech }) => {
    const kind = of as ShipKind;
    const face = shipFace(kind);
    const { lead, pals, with: text, why } = HULL_TEXT[face.id as Hull];
    return {
      ...face, tech, lead, line: { order: 'build', of }, note: noted(face, own.filter((s) => s.owner === me && s.kind === of).length),
      up: { title: 'Справится с', mood: 'good', faces: SEA[kind].beats.map(shipFace), signs: [], text: why[0] },
      down: { title: 'Беречь от', mood: 'bad', faces: SEA[kind].fears.map(shipFace), signs: [], text: why[1] },
      pals: { title: 'С кем', ids: pals, text },
    };
  });
}

function units(seen: Game, me: PowerId): Recruit[] {
  const { units: own } = civilians(seen);
  return GROUPS.Отряды.kinds(seen, me).map(({ of, tech }) => {
    const name = word('unit', of);
    const { lead, pals, with: text, gives, needs } = UNIT_TEXT[of as UnitKind];
    return {
      id: of, art: 'units', of, name, kind: name, tech, lead, line: { order: 'hire', of }, note: 'встанет у столицы через ход',
      stats: [['есть на карте', own.filter((u) => u.power === me && u.kind === of).length]],
      up: { title: 'Что делает', mood: 'good', faces: [], signs: gives[0], text: gives[1] },
      down: { title: 'Что нужно', mood: 'calm', faces: [], signs: needs[0], text: needs[1] },
      pals: { title: 'С кем', ids: pals, text },
    };
  });
}

function workers(seen: Game, me: PowerId): Recruit[] {
  const own = industry(seen).workers[me]!;
  return WORKER_LEVELS.map((level, i) => {
    const { total, sick } = own[level];
    const { labor } = WORKERS[level];
    const name = word('worker', level);
    const { lead, pals, with: text, gives, needs } = WORKER_TEXT[level as WorkerLevel];
    return {
      id: level, art: 'workers', of: level, name, kind: name, lead,
      tech: shut(!i || trainingOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, level), (t) => t.training === level),
      line: i ? { order: 'train', of: level } : { order: 'recruit', of: '' }, note: '',
      stats: [['труд', labor], ...(sick ? [['больны', sick] as const] : []), ['дают труда', labor * (total - sick)]],
      up: { title: 'Что даёт', mood: 'good', faces: [], signs: gives[0], text: gives[1] },
      down: { title: 'Что ест', mood: 'calm', faces: [], signs: needs[0], text: needs[1] },
      pals: { title: 'Учёба', ids: pals, text },
    };
  });
}

const ROSTERS: Readonly<Record<HireSection, (seen: Game, me: PowerId) => Recruit[]>> = { Рабочие: workers, Армия: regiments, Флот: ships, Отряды: units };
export const roster = (section: HireSection, seen: Game, me: PowerId): Recruit[] => ROSTERS[section](seen, me);
