import { makeNoise, type Noise } from './noise.js';

/** Типы мира. */
export type WorldKind = 'ref' | 'continent' | 'islands' | 'coast' | 'realm' | 'town' | 'island';
export const WORLD_KINDS: readonly WorldKind[] = ['ref', 'continent', 'islands', 'coast', 'realm', 'town', 'island'];

/** Размер мира держав в клетках: ширина и высота. */
export const REALM_SIZE: readonly [number, number] = [48, 36];

/** Размер сцены по чертежу в клетках: ширина и высота. Соотношение сторон как у картинки-цели, 3:2 при взгляде под 45°. */
export const TOWN_SIZE: readonly [number, number] = [15, 14];
/** Сцены по чертежу: расположение задано данными (src/blueprint), а не правилами. */
/** Остров вокруг сцены town: тот же масштаб, кадр больше. */
export const ISLAND_SIZE: readonly [number, number] = [34, 30];
export const isBlueprint = (kind: WorldKind): boolean => kind === 'town' || kind === 'island';
const blueprintSize = (kind: WorldKind): readonly [number, number] => (kind === 'island' ? ISLAND_SIZE : TOWN_SIZE);

/** Размер мира в клетках по типу. */
export function worldSize(kind: WorldKind): number {
  return kind === 'ref' ? 14 : kind === 'realm' ? REALM_SIZE[0] : isBlueprint(kind) ? blueprintSize(kind)[0] : 22;
}

/** Номер в парах настроек [обычный мир, «как на референсе»]. */
export function pairIndex(kind: WorldKind): 0 | 1 {
  return kind === 'ref' || isBlueprint(kind) ? 1 : 0;
}

/** Общие сведения об одном мире. Настроек здесь нет: каждый этап получает только свою часть. */
export interface Ctx {
  seed: number;
  kind: WorldKind;
  cols: number;
  rows: number;
  /** Площадь мира в долях от 240 клеток: на неё умножается число попыток расстановки. */
  area: number;
  /**
   * Шум мира. Это не поток с состоянием, а хеш от (номер мира, два числа): лишний вызов в одном модуле
   * не сдвигает числа в другом.
   */
  noise: Noise;
  /** Случайное число от 0 до 1 по номеру попытки a и номеру решения b. */
  rnd(a: number, b?: number): number;
  /** Отдельный шум для модуля по имени. Новый код берёт числа отсюда, чтобы не пересекаться с чужими. */
  stream(name: string): Noise;
}

export function makeCtx(seed: number, kind: WorldKind, sizeOverride?: number): Ctx {
  const noise = makeNoise(seed);
  const size = sizeOverride ?? worldSize(kind);
  const rows = sizeOverride === undefined && kind === 'realm' ? REALM_SIZE[1] : sizeOverride === undefined && isBlueprint(kind) ? blueprintSize(kind)[1] : size;
  return {
    seed: seed | 0,
    kind,
    cols: size,
    rows,
    area: (size * rows) / 240,
    noise,
    rnd: (a, b) => noise.h2(a * 7 + 3, 911 + (b || 0) * 13),
    stream: (name) => {
      let h = 2166136261;
      for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
      return makeNoise((seed | 0) ^ h);
    },
  };
}
