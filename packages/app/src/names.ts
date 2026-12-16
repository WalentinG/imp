// Имена держав, отрядов и руд живут в словаре `words.ts`; здесь — старые входы к ним и имена работ, которых в `content` нет.
import { word } from './words.ts';

export { powerName } from './words.ts';

const WORKS: Readonly<Record<string, string>> = { level: 'уровень', road: 'дорога', rail: 'рельсы', port: 'порт', town: 'город', fort: 'форт', survey: 'разведка' };

export const unitName = (kind: string): string => word('unit', kind);
export const workName = (kind: string): string => WORKS[kind] ?? kind;
export const oreName = (ore: string): string => word('good', ore);
