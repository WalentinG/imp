// Каталог деревьев. Алгоритм леса знает только названия наборов («взрослые хвойные», «лиственная группа»);
// какие картинки в них входят, решает каталог. Чтобы заменить все деревья, достаточно подать другой каталог
// с теми же названиями наборов.

import { PX_PER_CELL, SPRITES, type SpriteSet } from '../../assets/sprites.js';

export type TreeForm = 'tree' | 'group' | 'sapling';
export type TreeCategory = 'broadleaf' | 'conifer' | 'mixed' | 'dry';
export type TreeAge = 'young' | 'adult' | 'old';

export interface TreeAsset {
  /** «набор/номер», например trees2/0. */
  id: string;
  sprite: { set: SpriteSet; index: number };
  form: TreeForm;
  category: TreeCategory;
  species: string;
  age: TreeAge;
  /** Ширина кроны и высота в клетках карты при масштабе 1. */
  crownWidth: number;
  height: number;
  /** Точка опоры в точках спрайта. */
  anchor: [number, number];
}

/** Наборы, из которых алгоритм выбирает дерево. */
export type TreePoolName =
  | 'group.broadleaf' | 'group.conifer' | 'group.mixed'
  | 'broadleaf.adult' | 'broadleaf.young' | 'conifer.adult' | 'conifer.young'
  | 'riverside' | 'dry';

export interface TreePool {
  /** Части набора: доля и деревья. Внутри части деревья равновероятны. */
  parts: { share: number; assets: string[] }[];
  /** Масштаб: наименьший и разброс. */
  scale: [base: number, spread: number];
  /** Брать деревья по очереди, а не случайно. */
  alternate?: boolean;
}

export interface TreeCatalog {
  id: string;
  assets: Record<string, TreeAsset>;
  pools: Record<TreePoolName, TreePool>;
}

type Meta = [form: TreeForm, category: TreeCategory, species: string, age: TreeAge];
const B = 'broadleaf', C = 'conifer';
// описание листов: assets/atlases/veg-rock-meta.json и README проекта, партии 5 и 6
const META: Partial<Record<SpriteSet, Meta[]>> = {
  trees: [
    ['tree', B, 'broadleaf', 'young'], ['tree', B, 'broadleaf', 'young'],
    ['tree', B, 'broadleaf', 'adult'], ['tree', B, 'broadleaf', 'adult'], ['tree', B, 'broadleaf', 'adult'], ['tree', B, 'broadleaf', 'adult'],
    ['tree', B, 'oak', 'old'], ['tree', B, 'oak', 'old'],
    ['tree', C, 'spruce', 'young'], ['tree', C, 'spruce', 'young'],
    ['tree', C, 'spruce', 'adult'], ['tree', C, 'spruce', 'adult'], ['tree', C, 'spruce', 'adult'], ['tree', C, 'spruce', 'adult'],
    ['tree', C, 'pine', 'old'], ['tree', C, 'pine', 'old'],
  ],
  trees2: [
    ['tree', B, 'oak', 'adult'], ['tree', B, 'beech', 'adult'], ['tree', B, 'birch', 'adult'], ['tree', B, 'linden', 'adult'],
    ['tree', B, 'maple', 'adult'], ['tree', B, 'willow', 'adult'], ['tree', B, 'poplar', 'adult'], ['tree', B, 'elm', 'adult'],
    ['tree', C, 'spruce', 'young'], ['tree', C, 'spruce', 'young'], ['tree', C, 'spruce', 'adult'], ['tree', C, 'spruce', 'adult'],
    ['tree', C, 'pine', 'adult'], ['tree', C, 'pine', 'adult'],
    ['tree', 'dry', 'dead', 'old'], ['tree', 'dry', 'half-dead', 'old'],
  ],
  groups: [
    ['group', B, 'broadleaf', 'adult'], ['group', B, 'birch', 'adult'], ['group', B, 'broadleaf', 'adult'], ['group', B, 'broadleaf', 'adult'],
    ['group', C, 'spruce', 'adult'], ['group', C, 'spruce', 'adult'], ['group', C, 'spruce', 'adult'],
    ['group', 'mixed', 'mixed', 'adult'], ['group', 'mixed', 'mixed', 'adult'],
  ],
};
// лист «порода и возраст»: шесть пород в столбцах, четыре возраста в строках (assets/catalog, семейство trees-ages)
const AGE_SPECIES: [string, TreeCategory][] = [['hornbeam', B], ['ash', B], ['alder', B], ['fir', C], ['larch', C], ['pine', C]];
const AGE_ROWS: [TreeForm, TreeAge][] = [['sapling', 'young'], ['tree', 'young'], ['tree', 'adult'], ['tree', 'old']];
META.treeages = AGE_ROWS.flatMap(([form, age]) => AGE_SPECIES.map(([species, category]): Meta => [form, category, species, age]));
META.treeages2 = AGE_ROWS.flatMap(([form, age]) => (['oak', 'beech', 'birch', 'linden', 'maple', 'willow'] as const).map((species): Meta => [form, B, species, age]));
// молодые деревца лежат на листе подлеска под номерами 4–6
const SAPLINGS: [number, Meta][] = [4, 5, 6].map((i) => [i, ['sapling', B, 'broadleaf', 'young']]);

const ids = (set: SpriteSet, list: number[]): string[] => list.map((i) => `${set}/${i}`);

function buildDefault(): TreeCatalog {
  const assets: Record<string, TreeAsset> = {};
  const add = (set: SpriteSet, index: number, m: Meta): void => {
    const s = SPRITES[set][index];
    assets[`${set}/${index}`] = { id: `${set}/${index}`, sprite: { set, index }, form: m[0], category: m[1], species: m[2], age: m[3], crownWidth: s[3] / PX_PER_CELL, height: s[6] / PX_PER_CELL, anchor: [s[5], s[6]] };
  };
  (Object.keys(META) as SpriteSet[]).forEach((set) => META[set]!.forEach((m, i) => add(set, i, m)));
  SAPLINGS.forEach(([i, m]) => add('under', i, m));
  return {
    id: 'default',
    assets,
    pools: {
      'group.broadleaf': { parts: [{ share: 1, assets: ids('groups', [0, 1, 2, 3]) }], scale: [0.85, 0.3] },
      'group.conifer': { parts: [{ share: 1, assets: ids('groups', [4, 5, 6]) }], scale: [0.85, 0.3] },
      'group.mixed': { parts: [{ share: 1, assets: ids('groups', [7, 8, 2]) }], scale: [0.85, 0.3] },
      'broadleaf.adult': { parts: [{ share: 0.7, assets: ids('trees2', [0, 1, 3, 4, 7, 2, 6]) }, { share: 0.3, assets: ids('trees', [4, 5, 6, 7]) }], scale: [0.82, 0.36] },
      'broadleaf.young': { parts: [{ share: 0.15, assets: ids('under', [4, 5, 6]) }, { share: 0.85, assets: ids('trees', [0, 1, 2, 3]) }], scale: [0.9, 0.3] },
      'conifer.adult': { parts: [{ share: 0.55, assets: ids('trees2', [10, 11, 13, 12]) }, { share: 0.45, assets: ids('trees', [12, 13, 14, 15, 11]) }], scale: [0.85, 0.35] },
      'conifer.young': { parts: [{ share: 0.5, assets: ids('trees2', [8, 9, 10]) }, { share: 0.5, assets: ids('trees', [8, 9, 10]) }], scale: [0.8, 0.3] },
      riverside: { parts: [{ share: 1, assets: ids('trees2', [5]) }], scale: [0.8, 0.3] },
      dry: { parts: [{ share: 1, assets: ids('trees2', [14, 15]) }], scale: [0.9, 0], alternate: true },
    },
  };
}

const CATALOGS = new Map<string, TreeCatalog>();

/** Добавляет каталог. Проверяет, что все наборы на месте и ссылаются на существующие деревья. */
export function registerTreeCatalog(cat: TreeCatalog): void {
  for (const name of Object.keys(DEFAULT_TREE_CATALOG.pools) as TreePoolName[]) {
    const pool = cat.pools[name];
    if (!pool || !pool.parts.length) throw new Error(`каталог «${cat.id}»: нет набора «${name}»`);
    for (const part of pool.parts) {
      if (!part.assets.length) throw new Error(`каталог «${cat.id}»: в наборе «${name}» пустая часть`);
      for (const id of part.assets) if (!cat.assets[id]) throw new Error(`каталог «${cat.id}»: в наборе «${name}» нет дерева «${id}»`);
    }
  }
  CATALOGS.set(cat.id, cat);
}

export function treeCatalog(id: string): TreeCatalog {
  const cat = CATALOGS.get(id);
  if (!cat) throw new Error(`нет каталога деревьев «${id}»`);
  return cat;
}

/**
 * Выбор дерева из набора. u выбирает часть набора по долям, v выбирает дерево внутри части,
 * i номер попытки (для наборов, где деревья берутся по очереди).
 */
export function pickTree(cat: TreeCatalog, name: TreePoolName, u: number, v: number, i: number): TreeAsset {
  const pool = cat.pools[name];
  let part = pool.parts[pool.parts.length - 1], acc = 0;
  for (const p of pool.parts) {
    acc += p.share;
    if (u < acc) { part = p; break; }
  }
  const id = pool.alternate ? part.assets[i % part.assets.length] : part.assets[Math.floor(v * part.assets.length)];
  return cat.assets[id];
}

export const DEFAULT_TREE_CATALOG: TreeCatalog = buildDefault();
registerTreeCatalog(DEFAULT_TREE_CATALOG);
