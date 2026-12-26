// Картинки полков и местности. Полки — те же, что в «Найме»; у племён и генерала своих пока нет — стоят похожие.
import { SPECS, isArtillery, isCavalry } from '../core/index.ts';

const STAND_IN: Readonly<Record<string, string>> = { clubmen: 'levies', spearmen: 'pikemen', archers: 'bowmen', horseWarriors: 'squires', general: 'cuirassiers' };
const GUN: Readonly<Record<string, string>> = { royal: 'royalArtillery', heavy: 'heavyArtillery', siege: 'siegeArtillery' };
const LAND = ['firs-a', 'firs-b', 'firs-sparse', 'hillock'] as const;

const images = new Map<string, HTMLImageElement>();

function load(name: string, url: string): Promise<void> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = img.onerror = () => done();
    img.src = url;
    images.set(name, img);
  });
}

export const artOf = (kind: string): string => STAND_IN[kind] ?? kind;
export const gunArt = (guns: string): string => GUN[guns] ?? 'royalArtillery';
export const artUrl = (kind: string): string => `art/regiments/${artOf(kind)}.webp`;

/** Загрузить всё разом: полков три десятка, картинки малы. */
export function loadArt(): Promise<void[]> {
  const kinds = new Set(Object.keys(SPECS).map(artOf));
  return Promise.all([...[...kinds].map((k) => load(k, `art/regiments/${k}.webp`)), ...LAND.map((k) => load(k, `art/land/${k}.webp`))]);
}

export const image = (name: string): HTMLImageElement | undefined => {
  const img = images.get(name);
  return img && img.naturalWidth ? img : undefined;
};

/** Высота фигуры на поле по роду войск. */
export function tall(kind: string): number {
  const s = SPECS[kind];
  if (!s) return 70;
  return isArtillery(s) ? 70 : isCavalry(s) || s.arm === 'general' ? 92 : 80;
}
