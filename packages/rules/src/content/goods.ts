// Товары склада. Источник: «Свод правил — земля и перевозки», разделы 2 и 5.

export const GOODS = ['grain', 'meat', 'wool', 'horses', 'timber', 'iron', 'coal', 'copper', 'tin', 'fish', 'lumber', 'castIron'] as const;
export type Good = (typeof GOODS)[number];

/** Набор товаров: чего сколько. Пропущенное — ноль. */
export type Bundle = Readonly<Partial<Record<Good, number>>>;

export const isGood = (name: string): name is Good => (GOODS as readonly string[]).includes(name);

/** Руда, которую находит старатель (К5). */
export const ORES = ['iron', 'coal', 'copper', 'tin'] as const;
export type Ore = (typeof ORES)[number];

/** С2: стартовый склад державы — доски и чугун. */
export const START_STOCK: Bundle = Object.freeze({ lumber: 10, castIron: 10 });
