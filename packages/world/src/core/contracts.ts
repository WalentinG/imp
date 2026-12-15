// Модель данных мира: всё, чем этапы обмениваются между собой. Менять только по согласованию:
// от этого файла зависят все модули.

import type { Sprite, SpriteSet } from '../assets/sprites.js';
import type { Streams } from '../hydrology/streams.js';
import type { Landform } from '../terrain/landform.js';
import type { Occupied } from './occupancy.js';

export type { Sprite, SpriteSet };

/** Точка в клетках карты: x вправо, z вниз (к зрителю). */
export type Point = [x: number, z: number];
export type Polyline = Point[];
/** Множители цвета: красный, зелёный, синий. */
export type Tint = [number, number, number];
/** Поле: значение в любой точке карты. */
export type Field = (x: number, z: number) => number;

/** Поле расстояний до берега. */
export interface ShoreField {
  /** Расстояние до берега в клетках: плюс на суше, минус в море. */
  at(x: number, z: number): number;
  /** Узлов сетки на клетку. */
  readonly perCell: number;
  readonly width: number;
  readonly height: number;
  /** Значения в узлах сетки, строками. */
  readonly data: Float32Array;
}

/** Этап coast: форма суши и характер берега. */
export interface Coast {
  shore: ShoreField;
  /** Пологость берега рядом с точкой: 0 скалистый, 1 пологий. */
  gentle: Field;
  /** Доля пляжа рядом с точкой: от 0 до 1. */
  beach: Field;
  /** Высота зубцов скалистой кромки. */
  crag: Field;
  /** Высота островка у скалистого берега по расстоянию до берега s; -1, если островка нет. */
  islet(x: number, z: number, s: number): number;
}

/** Поставленный объект. Набор и номер указывают на спрайт в таблице. */
export interface Placement {
  set: SpriteSet;
  index: number;
  x: number;
  z: number;
  scale: number;
}

/** Постройка, поле, причал, корабль. */
export interface Built extends Placement {
  /** Ширина объекта в клетках: по ней соседние этапы считают площадку и просвет в лесу. */
  width: number;
  /** Стоит на земле и занимает место (постройки и поля, но не корабли). */
  solid: boolean;
}

/** Горная накладка вдоль хребта. */
export interface Massif extends Placement {
  snow: boolean;
}

/** Плоское пятно земли: пашня, посевы, пастбище. Рисуется на земле, а не стоит на ней. */
export interface Patch {
  /** Номер в наборе groundpatch. */
  index: number;
  x: number;
  z: number;
  scale: number;
}

/** Пруд или озерцо: овал стоячей воды на суше. */
export interface Pond {
  x: number;
  z: number;
  /** Полуоси в клетках. */
  rx: number;
  rz: number;
}

/** Страна: великая держава или малая страна. */
export interface Country {
  id: number;
  name: string;
  /** Цвет на карте: красный, зелёный, синий, от 0 до 255. */
  color: [number, number, number];
  great: boolean;
  /** Номер столичной провинции. */
  capital: number;
  provinces: number[];
  /** Насколько страна северная: 0 юг карты, 1 север. От этого зависят лес и облик городов. */
  north: number;
  /** Номер спрайта столицы в наборе capitals (у великих) или minorcaps (у малых). */
  capitalStyle: number;
}

/** Провинция: участок суши с одним городом. */
export interface Province {
  id: number;
  /** Место города. */
  x: number;
  z: number;
  country: number;
  /** Ближайшая точка берега для порта; null, если провинция не у моря. */
  coast: Point | null;
  /** Граничит с другой страной. */
  border: boolean;
  neighbors: number[];
}

/** Этап realm: политическая карта. У миров без держав списки пустые. */
export interface Realm {
  countries: Country[];
  provinces: Province[];
  /** Сетка владений: perCell узлов на клетку; в узле номер провинции и страны или -1 (море, ничья земля). */
  grid: { perCell: number; width: number; height: number; province: Int16Array; country: Int16Array; cost: Float32Array; river: Uint8Array };
  provinceAt(x: number, z: number): number;
  countryAt(x: number, z: number): number;
  /** Поправка к доле хвойных в точке: на севере больше, на юге меньше. */
  coniferOffset: Field;
}

/** Этап settlement. */
export interface Settlement {
  placements: Built[];
  /** Плоские пятна земли у хозяйств. */
  patches?: Patch[];
  /** Дороги: опорные точки, изгиб добавляет отрисовка. */
  roads: Polyline[];
  /** Пруды. */
  ponds?: Pond[];
}

/** Роль предмета на карте. От неё зависят тени и порядок отрисовки. */
export type ItemRole =
  /** постройки, поля, причалы, корабли из расселения */
  | 'placed'
  /** горные накладки */
  | 'massif'
  /** деревья, группы, кусты, мелочь на лугах */
  | 'plant'
  /** камни: выходы в предгорьях, валуны и камыш у рек, береговые скалы */
  | 'rock';

/** Всё, что стоит на земле. */
export interface Item extends Placement {
  role: ItemRole;
  /** Номер слоя по схеме из шестнадцати (2 накладки, 9 растительность, 10 природные детали, 11 ресурсы, 12 инфраструктура, 13 поселения, 14 юниты). */
  layer: number;
  tint?: Tint;
  /** Береговая скала: у её края в воде рисуется пена. */
  coastal?: boolean;
  /** Для растений: плотность леса в этой точке, от 0 до 1. По ней считается оттенок. */
  density?: number;
  /** Для деревьев: идентификатор в каталоге деревьев. */
  asset?: string;
  /** Для деревьев экологической модели: порода и возраст от 0 (подрост) до 1 (старое). */
  species?: string;
  treeAge?: number;
}

/** Проба лесного поля в точке. */
export interface ForestSample {
  /** Плотность леса от 0 до 1. */
  density: number;
  /** Расстояние до ближайшей реки в клетках. */
  riverDist: number;
  /** Высота земли. */
  height: number;
  /** Сила лесной области до полян и ограничений, от 0 до 1. */
  region: number;
  /** Сила пояса предгорий, от 0 до 0,75. */
  foothill: number;
}

/** Этап forestField: где растёт лес и какой. О спрайтах не знает. */
export interface ForestField {
  sample(x: number, z: number): ForestSample;
  density: Field;
  /** Доля хвойных в точке, от 0 до 1. */
  conifer(x: number, z: number, s: ForestSample): number;
}

/** Результат этапа расстановки: предметы и занятые ими места. */
export interface Planting {
  items: Item[];
  occupied: Occupied;
}

/** Этап plantTint: оттенки растений, по порядку предметов соответствующих этапов. */
export interface PlantTint {
  forest: Tint[];
  undergrowth: Tint[];
}

/** Результаты всех этапов по именам. */
export interface Outputs {
  coast: Coast;
  ridges: Polyline[];
  /** Формы рельефа и сеть стока; null, если рельеф считается прежними формулами. */
  landform: Landform | null;
  streams: Streams;
  massifs: Massif[];
  rivers: Polyline[];
  realm: Realm;
  settlement: Settlement;
  height: Field;
  forestField: ForestField;
  forest: Planting;
  undergrowth: Planting;
  rocks: Planting;
  coastRocks: Planting;
  plantTint: PlantTint;
  items: Item[];
}
export type StageName = keyof Outputs;
