// Зарисовки летописи: где на листе 400 × 170 стоят полки и куда идут стрелки. Рисует их loreArt.ts. DOM нет.
import type { Arm } from '@imp/rules/content';

/** Полк: кто, x середины, y подошв, рост. Наши смотрят вправо, враг — влево. */
export type Man = readonly [who: 'me' | Arm, x: number, y: number, tall: number];
type Spot = readonly [x: number, y: number];
/** Стрелка: `go` — идут, `halt` — идут и встали, `fire` — стреляют, `shot` — то же без дыма, `spent` — стреляют и не достают. `bend` — изгиб: вверх меньше нуля. */
export interface Mark {
  readonly how: 'go' | 'halt' | 'fire' | 'shot' | 'spent';
  readonly foe?: true;
  readonly from: Spot;
  readonly to: Spot;
  readonly bend?: number;
}
export interface Scene {
  readonly land?: 'forest' | 'hills' | 'mountains';
  /** Стена форта: с какого x и какая — целая, пробитая, с двором за ней, наша слева или с дырой под сбитой пушкой. */
  readonly wall?: readonly [x: number, state: 'whole' | 'broken' | 'yard' | 'ours' | 'hole'];
  readonly ours: readonly Man[];
  readonly foes: readonly Man[];
  readonly marks: readonly Mark[];
}

const go = (from: Spot, to: Spot, bend = 0): Mark => ({ how: 'go', from, to, bend });
const halt = (from: Spot, to: Spot, bend = 0): Mark => ({ how: 'halt', from, to, bend });
const fire = (from: Spot, to: Spot, bend = 0): Mark => ({ how: 'fire', from, to, bend });
const shot = (from: Spot, to: Spot, bend = 0): Mark => ({ how: 'shot', from, to, bend });
/** То же у врага: красными чернилами. */
const foe = (mark: Mark): Mark => ({ ...mark, foe: true });

/** Орудие за строем: в летописи пехоты оно тяжёлое, в летописи пушки — она сама. */
const guarded = (gun: Man[0]): Scene => ({ ours: [[gun, 58, 146, 66], ['lineInfantry', 160, 154, 88], ['lineInfantry', 206, 150, 86]], foes: [['lightCavalry', 345, 154, 88]], marks: [foe(halt([294, 116], [250, 116])), fire([102, 106], [318, 56], -52)] });

export const SCENES = {
  shield: { ours: [['heavyInfantry', 48, 142, 84], ['me', 148, 152, 90]], foes: [['heavyInfantry', 345, 150, 88]], marks: [foe(fire([294, 80], [196, 96]))] },
  loose: { ours: [['me', 45, 118, 66], ['me', 100, 156, 78], ['me', 160, 122, 66]], foes: [['heavyInfantry', 345, 150, 88]], marks: [foe(fire([296, 84], [200, 76], -10)), foe(fire([296, 106], [148, 134], 12))] },
  hide: { land: 'forest', ours: [['me', 70, 154, 80], ['me', 150, 146, 72]], foes: [['lanceCavalry', 340, 154, 92]], marks: [foe(halt([290, 112], [206, 112]))] },
  flank: { ours: [['me', 60, 112, 64], ['me', 160, 156, 84]], foes: [['lightInfantry', 290, 156, 84]], marks: [go([204, 124], [246, 124]), go([92, 66], [306, 62], -34)] },
  pikes: { ours: [['me', 40, 150, 90], ['me', 96, 154, 94], ['me', 152, 150, 90]], foes: [['lanceCavalry', 335, 154, 94]], marks: [foe(halt([282, 106], [204, 106]))] },
  guarded: guarded('heavyArtillery'),
  guardedGun: guarded('me'),
  hole: { wall: [212, 'hole'], ours: [['heavyArtillery', 44, 138, 56], ['me', 118, 156, 82], ['me', 166, 154, 80]], foes: [['lineInfantry', 340, 86, 56]], marks: [go([198, 118], [252, 134], -8)] },
  open: { wall: [212, 'hole'], ours: [['me', 52, 154, 74], ['lineInfantry', 150, 158, 80]], foes: [['lineInfantry', 340, 86, 56]], marks: [fire([98, 110], [254, 104], -46), go([182, 128], [250, 138], -6)] },
  crowd: { wall: [262, 'whole'], ours: [['me', 40, 128, 62], ['me', 96, 124, 62], ['me', 152, 128, 62], ['me', 66, 157, 72], ['me', 128, 157, 72], ['me', 190, 157, 72]], foes: [['heavyArtillery', 335, 86, 54]], marks: [{ how: 'spent', from: [196, 72], to: [296, 54], bend: -16 }] },
  pierce: { wall: [250, 'whole'], ours: [['me', 60, 152, 84], ['me', 140, 156, 88]], foes: [['lineInfantry', 296, 86, 56], ['heavyArtillery', 360, 86, 50]], marks: [fire([186, 88], [276, 58], -10)] },
  convoy: { wall: [270, 'whole'], ours: [['heavyArtillery', 50, 146, 64], ['me', 140, 156, 84], ['me', 190, 152, 82]], foes: [['heavyArtillery', 340, 86, 54]], marks: [foe(fire([296, 52], [222, 92], -6))] },
  convoyGun: { wall: [270, 'whole'], ours: [['me', 50, 146, 64], ['lineInfantry', 140, 156, 84], ['lineInfantry', 190, 152, 82]], foes: [['heavyArtillery', 340, 86, 54]], marks: [foe(fire([296, 52], [222, 92], -6))] },
  heights: { land: 'mountains', ours: [['me', 60, 100, 68], ['me', 120, 118, 72]], foes: [['lineInfantry', 268, 158, 78], ['lanceCavalry', 350, 158, 84]], marks: [foe(halt([236, 122], [168, 98], -8))] },
  volley: { ours: [['me', 60, 150, 84], ['me', 140, 156, 88]], foes: [['lineInfantry', 300, 154, 86], ['lineInfantry', 356, 150, 84]], marks: [fire([192, 86], [276, 90])] },
  behind: { ours: [['me', 60, 146, 88], ['lineInfantry', 164, 156, 88]], foes: [['lineInfantry', 340, 152, 88]], marks: [fire([112, 74], [316, 84], -36), foe(go([304, 126], [228, 126]))] },
  hill: { land: 'hills', ours: [['me', 60, 92, 74], ['me', 130, 104, 74]], foes: [['lineInfantry', 300, 158, 78], ['lineInfantry', 350, 158, 78]], marks: [fire([178, 46], [286, 82], -14), foe(halt([272, 128], [206, 112]))] },
  lob: { wall: [226, 'yard'], ours: [['me', 50, 154, 82], ['me', 130, 154, 82]], foes: [['heavyInfantry', 345, 156, 74]], marks: [shot([164, 84], [342, 74], -80)] },
  bowmen: { ours: [['me', 50, 148, 82], ['lineInfantry', 152, 156, 92], ['lineInfantry', 200, 152, 90]], foes: [['lineInfantry', 348, 154, 88]], marks: [shot([88, 78], [330, 58], -46), foe(halt([318, 120], [240, 120]))] },
  ridden: { ours: [['me', 70, 154, 88]], foes: [['lightCavalry', 300, 154, 96]], marks: [foe(go([244, 104], [128, 104], -16))] },
  plate: { ours: [['me', 60, 150, 82], ['me', 135, 156, 86]], foes: [['lineInfantry', 296, 154, 88], ['lineInfantry', 350, 150, 86]], marks: [{ how: 'spent', from: [180, 84], to: [262, 84], bend: -14 }] },
  shotAndSabre: { ours: [['me', 90, 154, 98]], foes: [['heavyInfantry', 325, 154, 88]], marks: [fire([150, 80], [274, 80], -14), go([150, 122], [270, 122])] },
  cuirass: { ours: [['me', 105, 154, 98]], foes: [['lightCavalry', 300, 154, 92]], marks: [go([164, 96], [240, 96]), foe(halt([240, 124], [174, 124]))] },
  raid: { ours: [['lineInfantry', 130, 156, 76], ['me', 52, 112, 76]], foes: [['lineInfantry', 206, 156, 76], ['heavyArtillery', 340, 140, 66]], marks: [go([98, 56], [326, 66], -38), go([152, 132], [184, 132])] },
  horseWall: { wall: [232, 'whole'], ours: [['me', 80, 156, 92]], foes: [['heavyArtillery', 330, 86, 54]], marks: [halt([140, 124], [214, 124]), foe(fire([282, 50], [130, 66], -12))] },
  onPikes: { ours: [['me', 75, 154, 94]], foes: [['lineInfantry', 250, 150, 90], ['lineInfantry', 302, 154, 94], ['lineInfantry', 354, 150, 90]], marks: [halt([134, 106], [206, 106])] },
  woods: { land: 'forest', ours: [['me', 75, 156, 88]], foes: [['lightInfantry', 335, 154, 76]], marks: [halt([134, 118], [218, 118])] },
  ram: { ours: [['me', 80, 154, 96]], foes: [['heavyInfantry', 330, 154, 86]], marks: [go([140, 88], [276, 88]), go([146, 106], [280, 106]), go([140, 124], [276, 124])] },
  gallop: { ours: [['me', 95, 154, 94]], foes: [['heavyInfantry', 340, 154, 88]], marks: [foe(fire([290, 84], [150, 44], -8)), foe(fire([290, 104], [180, 142], 8)), go([154, 104], [240, 104])] },
  grape: { ours: [['me', 85, 152, 82]], foes: [['lineInfantry', 268, 154, 84], ['lineInfantry', 316, 150, 82], ['lineInfantry', 362, 154, 84]], marks: [fire([142, 104], [240, 78], -4), shot([150, 108], [240, 106]), shot([148, 113], [240, 134], 4)] },
  sabres: { ours: [['me', 75, 152, 80]], foes: [['lightCavalry', 310, 154, 94]], marks: [foe(go([256, 100], [134, 100], -20))] },
  breach: { wall: [226, 'broken'], ours: [['me', 56, 156, 76], ['lineInfantry', 146, 158, 76], ['lanceCavalry', 200, 158, 80]], foes: [['heavyArtillery', 356, 86, 50]], marks: [fire([106, 112], [304, 92], -66), go([242, 116], [310, 122], -8)] },
  hold: { wall: [0, 'ours'], ours: [['me', 82, 86, 62]], foes: [['lineInfantry', 300, 156, 84], ['lineInfantry', 354, 152, 82]], marks: [fire([130, 48], [292, 60], -26), foe(halt([262, 118], [186, 118]))] },
  /** Для главы «Форт»: пушка на уровень. */
  fort1: { wall: [130, 'whole'], ours: [], foes: [['heavyArtillery', 265, 86, 66]], marks: [] },
  fort2: { wall: [80, 'whole'], ours: [], foes: [['heavyArtillery', 170, 86, 66], ['heavyArtillery', 310, 86, 66]], marks: [] },
  fort3: { wall: [20, 'whole'], ours: [], foes: [['heavyArtillery', 90, 86, 66], ['heavyArtillery', 210, 86, 66], ['heavyArtillery', 330, 86, 66]], marks: [] },
} as const satisfies Readonly<Record<string, Scene>>;
export type SceneName = keyof typeof SCENES;
