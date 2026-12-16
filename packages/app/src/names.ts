// Русские имена держав. Полный словарь — дело части 3 плана экрана.
const POWERS: Readonly<Record<string, string>> = { england: 'Англия', france: 'Франция', holland: 'Голландия', portugal: 'Португалия', spain: 'Испания', sweden: 'Швеция' };

export const powerName = (id: string): string => POWERS[id] ?? id;
