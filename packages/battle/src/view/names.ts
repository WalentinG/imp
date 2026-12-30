// Слова боя: имена полков, родов войск, стран и местности.
import type { Fate, Ground } from '../core/index.ts';

export const KIND: Readonly<Record<string, string>> = {
  clubmen: 'Дубинщики', spearmen: 'Копейщики', archers: 'Лучники племени', horseWarriors: 'Конные воины',
  levies: 'Ополчение', pikemen: 'Пикинёры', arquebusiers: 'Аркебузиры', bowmen: 'Лучники', squires: 'Оруженосцы', knights: 'Рыцари', culverin: 'Кулеврина',
  calivermen: 'Каливерные стрелки', halberdiers: 'Алебардисты', musketeers: 'Мушкетёры', cossacks: 'Казаки', lancers: 'Уланы', harquebusiers: 'Конные аркебузиры',
  horseArtillery: 'Конная артиллерия', royalArtillery: 'Королевская артиллерия', skirmishers: 'Застрельщики', regulars: 'Регулярная пехота', grenadiers: 'Гренадеры',
  hussars: 'Гусары', cuirassiers: 'Кирасиры', lightArtillery: 'Лёгкая артиллерия', heavyArtillery: 'Тяжёлая артиллерия', sharpshooters: 'Меткие стрелки',
  rifleInfantry: 'Стрелковая пехота', guards: 'Гвардия', scouts: 'Разведчики', carbineers: 'Карабинеры', fieldArtillery: 'Полевая артиллерия', siegeArtillery: 'Осадная артиллерия',
  general: 'Генерал', gun: 'Пушка форта',
};
export const ARM: Readonly<Record<string, string>> = {
  lightInfantry: 'лёгкая пехота', lineInfantry: 'линейная пехота', heavyInfantry: 'тяжёлая пехота', archers: 'лучники',
  heavyCavalry: 'тяжёлая конница', lanceCavalry: 'копейная конница', lightCavalry: 'лёгкая конница', lightArtillery: 'лёгкая артиллерия', heavyArtillery: 'тяжёлая артиллерия', general: 'командует, не бьётся',
};
export const POWER: Readonly<Record<string, { name: string; of: string; color: string }>> = {
  england: { name: 'Англия', of: 'Англии', color: '#c8102e' }, france: { name: 'Франция', of: 'Франции', color: '#2a52be' }, holland: { name: 'Голландия', of: 'Голландии', color: '#f28c28' },
  portugal: { name: 'Португалия', of: 'Португалии', color: '#1e8f4e' }, spain: { name: 'Испания', of: 'Испании', color: '#e6bf00' }, sweden: { name: 'Швеция', of: 'Швеции', color: '#2f95ec' },
  tribe: { name: 'Племя', of: 'племени', color: '#8e44ad' },
};
export const GROUND: Readonly<Record<Ground, string>> = {
  open: 'Чистое поле', crops: 'Пашня', woods: 'Лес: укрывает от огня, идти вдвое дольше', hill: 'Холм: стрелок бьёт на клетку дальше',
  wall: 'Стена форта', breach: 'Пролом в стене',
};
export const FATE: Readonly<Record<Fate, string>> = { ok: 'в строю', broken: 'бежит', fled: 'бежал с поля', dead: 'погиб', captured: 'сдался', away: 'отведён' };

/** Умения рода войск — коротко, для планки. */
export function skills(kind: string, arm: string, fire: number): string {
  if (kind === 'clubmen') return 'толпа';
  if (kind === 'horseWarriors') return 'налёт, стреляют с седла';
  if (kind === 'grenadiers' || kind === 'guards') return 'залп с места, штурм';
  const by: Readonly<Record<string, string>> = {
    lightInfantry: fire ? 'рассыпной строй, отход после выстрела' : '', lineInfantry: 'стена против конницы, строй держит', heavyInfantry: 'залп с места', archers: 'бьют навесом через стену',
    lightCavalry: 'налёт, рубка бегущих', lanceCavalry: 'таран с трёх клеток', heavyCavalry: 'залп и сабли, кираса', lightArtillery: 'с передков, картечь', heavyArtillery: 'бьёт с места, пролом', general: 'возвращает дух',
  };
  return by[arm] ?? '';
}
