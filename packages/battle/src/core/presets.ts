// Готовые войска для полигона и прогонов: по эпохе и два племенных.
import type { Recruit } from './setup.ts';

const TEXT: Readonly<Record<string, string>> = {
  era1: 'pikemen*3 arquebusiers*3 bowmen*2 knights*1 culverin*1',
  era2: 'halberdiers*2 musketeers*3 calivermen*1 lancers*1 cossacks*1 horseArtillery*1 royalArtillery*1 general',
  era3: 'regulars*3 grenadiers*2 skirmishers*1 hussars*1 cuirassiers*1 lightArtillery*1 heavyArtillery*1 general',
  era4: 'rifleInfantry*3 guards*2 sharpshooters*1 scouts*1 carbineers*1 fieldArtillery*1 siegeArtillery*1 general',
  tribe: 'clubmen*4 spearmen*3 archers*3',
  horde: 'clubmen*3 spearmen*2 archers*3 horseWarriors*4',
  siege2: 'musketeers*3 calivermen*2 horseArtillery*4 cossacks*1',
  cav2: 'lancers*4 cossacks*4 harquebusiers*2',
};

export const army = (text: string): Recruit[] => text.split(' ').flatMap((part) => { const [kind, n] = part.split('*'); return Array.from({ length: Number(n ?? 1) }, () => ({ kind: kind! })); });
export const PRESETS: Readonly<Record<string, readonly Recruit[]>> = Object.fromEntries(Object.entries(TEXT).map(([name, text]) => [name, army(text)]));
