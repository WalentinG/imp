// Товары склада. Источник: «Свод правил — земля и перевозки», разделы 2 и 5;
// «Свод правил — промышленность», разделы 2, 4, 5 и 9; богатства — «Свод правил — новый свет», разделы 2 и 6.

// Порядок здесь — порядок товаров в событиях и при делении трюмов; новые добавляются в конец, перед деньгами.
export const GOODS = [
  'grain', 'meat', 'wool', 'horses', 'timber', 'iron', 'coal', 'copper', 'tin', 'fish',
  'lumber', 'castIron', 'paper', 'cloth', 'bronze', 'steel',
  'cotton', 'sugarCane', 'tobacco', 'furs', 'sugar', 'cigars', 'hats',
  'spices', 'silver', 'gold', 'gems', 'diamonds', // Й3, Й4: богатства Нового Света
  'money', // Д1: казна державы в долларах — такая же строка склада
] as const;
export type Good = (typeof GOODS)[number];

/** Набор товаров: чего сколько. Пропущенное — ноль. */
export type Bundle = Readonly<Partial<Record<Good, number>>>;

export const isGood = (name: string): name is Good => (GOODS as readonly string[]).includes(name);

/** Что находит старатель (К5); последние четыре — только в Новом Свете (Й4). */
export const ORES = ['iron', 'coal', 'copper', 'tin', 'silver', 'gold', 'gems', 'diamonds'] as const;
export type Ore = (typeof ORES)[number];

/** Е1, Е2: еда рабочих; порядок решает при равных запасах. */
export const FOODS = ['grain', 'meat', 'fish'] as const satisfies readonly Good[];
/** Е8: роскошь обученных рабочих. */
export const LUXURIES = ['sugar', 'cigars', 'hats'] as const satisfies readonly Good[];

/** С2, Д3: стартовый склад державы [Н]. Еда нужна до первой перевозки, бумага и деньги — на первые отряды. */
export const START_STOCK: Bundle = Object.freeze({ lumber: 10, castIron: 10, grain: 8, paper: 6, cloth: 4, money: 2500 });
