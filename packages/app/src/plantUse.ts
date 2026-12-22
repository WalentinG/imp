// Для чего изделие — два слова на «Заводе». Каждое сверено с ценами движка тестом `plant.test.ts`. DOM нет.
import type { Good } from '@imp/rules/content';

export const USE: Readonly<Partial<Record<Good, string>>> = {
  lumber: 'корабли и стройка', paper: 'учёба и отряды', castIron: 'стройка и оружие', cloth: 'солдаты и крестьяне', bronze: 'пушки и форты',
  steel: 'лучшие полки', sugar: 'для учеников', cigars: 'для подмастерьев', hats: 'для мастеров',
};
