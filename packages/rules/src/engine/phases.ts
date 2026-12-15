// 12 фаз хода в порядке мануала («Архитектура игрового движка», раздел 4).
// Какие модули работают в фазе и в каком порядке — решает список модулей партии (game.ts).

export const PHASES = [
  { id: 'diplomacy', title: 'Дипломатические предложения и ответы' },
  { id: 'victory', title: 'Проверка победы' },
  { id: 'trade', title: 'Торговые сделки' },
  { id: 'naval', title: 'Морские перехваты и бои' },
  { id: 'land', title: 'Сухопутные бои, смена владельцев' },
  { id: 'production', title: 'Производство, постройка отрядов, еда' },
  { id: 'delivery', title: 'Перевезённое и купленное поступает на склад' },
  { id: 'civilians', title: 'Работа гражданских отрядов' },
  { id: 'research', title: 'Наука и открытия' },
  { id: 'finance', title: 'Долги, проценты, банкротство' },
  { id: 'summary', title: 'Книга сделок и сводка хода' },
  { id: 'calendar', title: 'Смена года' },
] as const;

export type PhaseId = (typeof PHASES)[number]['id'];

/** Год после хода: до 1700 два года за ход, потом один. */
export function nextYear(year: number): number {
  return year < 1700 ? year + 2 : year + 1;
}
