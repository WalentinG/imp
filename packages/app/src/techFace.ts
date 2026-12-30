// Наука картинкой: что она даёт, то и нарисовано; какой раздел и какая цепочка. Всё — из полей строки `TECHS`, имён наук здесь нет. DOM — только сама картинка.
import { RECIPES, REGIMENTS, SHIPS, TECHS, TECH_IDS, isNewWorldTech, type TechId } from '@imp/rules/content';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { icon } from './icons.ts';
import { picture } from './tapMenu.ts';

export const BRANCHES = ['Земля', 'Мастерские', 'Держава', 'Армия', 'Флот', 'Новый Свет'] as const;
export type Branch = (typeof BRANCHES)[number];
export const BRANCH_SIGN: Readonly<Record<Branch, string>> = { Земля: 'grain', Мастерские: 'work', Держава: 'capital', Армия: 'arm:lineInfantry', Флот: 'ship:battle', 'Новый Свет': 'spices' };
const LAND = ['grain', 'meat', 'wool', 'timber', 'iron', 'copper', 'tin', 'coal'];
const ROMAN = ['', 'I', 'II', 'III', 'IV'];

interface Face {
  readonly branch: Branch;
  /** Науки одной цепочки стоят в ряд. */
  readonly chain: string;
  readonly draw: () => HTMLElement | null;
  readonly level?: string;
}

const drawn = (sign: string) => (): HTMLElement | null => picture(sign);
const deed = (name: string) => (): HTMLElement => el('img', { className: 'fig', src: `art/countries/${name}.webp`, alt: '' });

function faceOf(id: TechId): Face {
  const t = TECHS[id];
  const [good, level] = Object.entries(t.levels)[0] ?? [];
  if (good) return { branch: LAND.includes(good) ? 'Земля' : 'Новый Свет', chain: good, draw: () => figure('goods', good), level: ROMAN[Number(level)] ?? '' };
  if (t.recipe) return { branch: 'Мастерские', chain: 'recipe', draw: () => figure('goods', RECIPES[t.recipe!].output) };
  if (t.training) return { branch: 'Мастерские', chain: 'training', draw: () => figure('workers', t.training!) };
  if (t.regiment) return { branch: 'Армия', chain: REGIMENTS[t.regiment].arm, draw: () => figure('regiments', t.regiment!) };
  if (t.ship) return { branch: 'Флот', chain: SHIPS[t.ship].class, draw: () => figure('ships', t.ship!) };
  if (t.guns) return { branch: 'Армия', chain: 'fort', draw: drawn('arm:heavyArtillery') };
  if (t.fort) return { branch: 'Армия', chain: 'fort', draw: drawn('fort'), level: ROMAN[t.fort] ?? '' };
  if (t.catch) return { branch: 'Флот', chain: 'catch', draw: drawn('ship:fast') };
  if (t.roads) return { branch: 'Держава', chain: 'way', draw: drawn('sign:road') };
  if (t.rails) return { branch: 'Держава', chain: 'way', draw: () => figure('units', 'railBuilder') };
  if (t.towns) return { branch: 'Держава', chain: 'state', draw: drawn('town') };
  if (t.merchants) return { branch: 'Держава', chain: 'trade', draw: () => figure('units', 'merchant') };
  if (t.bids) return { branch: 'Держава', chain: 'trade', draw: drawn('Рынок') };
  if (t.credit) return { branch: 'Держава', chain: 'money', draw: drawn('money') };
  if (t.boost) return { branch: 'Держава', chain: 'learning', draw: drawn('paper') };
  if (t.slots) return { branch: 'Держава', chain: 'learning', draw: drawn('Наука') };
  if (t.embassies) return { branch: 'Держава', chain: 'state', draw: drawn('embassy') };
  if (t.mildWars) return { branch: 'Держава', chain: 'state', draw: deed('war') };
  if (t.cheapAttacks) return { branch: 'Армия', chain: 'money', draw: drawn('money') };
  if (t.battleLimit) return { branch: 'Армия', chain: 'state', draw: drawn('arm:lineInfantry') };
  if (t.unions) return { branch: 'Держава', chain: 'state', draw: deed('join') };
  // Сама ничего не даёт, только ведёт дальше.
  return { branch: 'Держава', chain: 'learning', draw: drawn('Наука') };
}

const FACES = new Map(TECH_IDS.map((id) => [id, faceOf(id)]));
export const branchOf = (id: TechId): Branch => FACES.get(id)!.branch;

/** Картинка науки; уровень клетки или форта — римской цифрой. На пути к цели (`step`) цифры нет: это шаг учёбы, а не постройка. */
export function techPicture(id: TechId, step = false): HTMLElement {
  const { draw, level } = FACES.get(id)!;
  return el('span', { className: 'art' }, draw(), level && !step ? el('b', { textContent: level }) : null);
}

/** Цепочки раздела: в каждой науки от первой к последней. `overseas` — есть ли в партии Новый Свет. */
export function chainsOf(branch: Branch, overseas: boolean): TechId[][] {
  const chains = new Map<string, TechId[]>();
  for (const id of TECH_IDS) {
    const face = FACES.get(id)!;
    if (face.branch !== branch || (!overseas && isNewWorldTech(id))) continue;
    chains.set(face.chain, [...(chains.get(face.chain) ?? []), id]);
  }
  return [...chains.values()].map((ids) => ids.sort((a, b) => TECHS[a].tier - TECHS[b].tier));
}
