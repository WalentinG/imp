// Русские имена держав, отрядов, работ и руд. Полный словарь — дело части 3 плана экрана.
const POWERS: Readonly<Record<string, string>> = { england: 'Англия', france: 'Франция', holland: 'Голландия', portugal: 'Португалия', spain: 'Испания', sweden: 'Швеция' };
const UNITS: Readonly<Record<string, string>> = { builder: 'строитель', engineer: 'инженер', explorer: 'старатель', railBuilder: 'путеец', merchant: 'купец' };
const WORKS: Readonly<Record<string, string>> = { level: 'уровень', road: 'дорога', rail: 'рельсы', port: 'порт', town: 'город', fort: 'форт', survey: 'разведка' };
const ORES: Readonly<Record<string, string>> = { iron: 'железо', coal: 'уголь', copper: 'медь', tin: 'олово', silver: 'серебро', gold: 'золото', gems: 'самоцветы', diamonds: 'алмазы' };

export const powerName = (id: string): string => POWERS[id] ?? id;
export const unitName = (kind: string): string => UNITS[kind] ?? kind;
export const workName = (kind: string): string => WORKS[kind] ?? kind;
export const oreName = (ore: string): string => ORES[ore] ?? ore;
