// Расчёт боя: правила Ч7–Ч18, Ч26–Ч49 и Г28 свода «Армия и бой», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD_ROUNDS, GUNS, REGIMENTS, SIEGE_ROUNDS, GUNPORT, WALL, type RegimentKind } from '../src/content/index.ts';
import { deepFreeze } from '../src/engine/index.ts';
import { createGame } from '../src/index.ts';
import { Rng, deployed, diceOf, fieldOf, groundOf } from '../src/modules/army/api.ts';
import { battle, type BattleResult, type Field, type Fighter } from '../src/modules/army/battle.ts';
import { GRID } from './front.ts';

type Force = Partial<Record<RegimentKind, number>>;
/** Армия: force({ bowmen: 3 }) — с потерями, если сказано. */
const force = (kinds: Force, losses = 0): Fighter[] =>
  Object.entries(kinds).flatMap(([kind, n]) => Array.from({ length: n! }, (_, i) => ({ id: `${kind}-${i + 1}`, kind: kind as RegimentKind, losses, points: 0 })));
const fight = (ours: Force, theirs: Force = {}, fort = 0): BattleResult => battle(force(ours), force(theirs), fort);
const tolls = (result: BattleResult): number[] => result.losses.map((l) => l.to);
/** Удары сторон по порядку, до случая: [атакующего, защитника]. */
function blows(ours: Fighter[], theirs: Fighter[], fort = 0, field: Field = {}): [number[], number[]] {
  const seen: [number[], number[]] = [[], []];
  battle(ours, theirs, fort, 'royal', (blow, attacker) => (seen[attacker ? 0 : 1].push(blow), blow), field);
  return seen;
}

test('Ч7: под стенами дистанции 13, 11, 9, 7, 5, 3 и четыре раунда на 1; в поле 6, 4, 2 и пять на 1', () => {
  assert.deepEqual([SIEGE_ROUNDS, FIELD_ROUNDS], [[13, 11, 9, 7, 5, 3, 1, 1, 1, 1], [6, 4, 2, 1, 1, 1, 1, 1]]);
  // Никто никого не одолел: раунды вышли.
  assert.equal(fight({ knights: 9 }, { knights: 1 }, 1).rounds, 10);
  assert.equal(fight({ pikemen: 1 }, { pikemen: 1 }).rounds, 8);
  // Лучники с дальностью 4 достают на 4 — во втором раунде поля; кулеврина под стенами бьёт с дистанции 3 — в шестом.
  assert.deepEqual([fight({ bowmen: 3 }, { levies: 1 }).rounds, fight({ pikemen: 3, culverin: 1 }, {}, 1).rounds], [2, 6]);
});

test('Ч8: огонь — если достаёт дальность; на дистанции 1 — большее из огня и рукопашной, артиллерия без заслона — только рукопашная', () => {
  assert.equal(fight({ pikemen: 2 }, { levies: 1 }).rounds, 4); // дальность 1
  assert.equal(fight({ arquebusiers: 2 }, { levies: 1 }).rounds, 3); // дальность 3: с дистанции 2
  // Аркебузир бьёт ополчение огнём и вплотную: 5 × (9 − 3) = 30 вместо 6 рукопашной.
  assert.deepEqual(blows(force({ arquebusiers: 1 }), force({ levies: 1 }))[0], [30, 37]); // второй залп — с места (Ч37)
  // Кулеврина вплотную — рукопашной: 1 × (9 − 5) = 4, а не 32 огнём.
  assert.deepEqual(blows(force({ pikemen: 2 }), force({ culverin: 1 }))[1].slice(0, 3), [32, 32, 4]);
});

test('Ч9: пока целы все пушки и стена, клинком за неё не достать никому; разбита пушка — в стене дыра: идёт рукопашная, остальные пушки стреляют', () => {
  const blind = fight({ knights: 9 }, { knights: 1 }, 1);
  assert.deepEqual([blind.won, blind.silenced, tolls(blind).at(-1)], [false, false, 0]);
  // На стену не лезут: шестнадцать пикинёров не нанесли ни удара, и с гарнизоном — тоже.
  assert.deepEqual([fight({ pikemen: 16 }, {}, 1).won, blows(force({ pikemen: 16 }), [], 1)[0], blows(force({ pikemen: 9 }), force({ pikemen: 2 }), 1)[0]], [false, [], []]);
  // Форт 2: кулеврина разбивает одну пушку (112) — дыра. В седьмом раунде пикинёры берут вторую клинком: потрёпанный на 9, сосед с фланга на 43; до того она стреляет.
  const hole = fight({ pikemen: 6, culverin: 1 }, {}, 2);
  assert.deepEqual([hole.won, hole.rounds, hole.fell], [true, 7, 'guns']);
  assert.deepEqual(blows(force({ pikemen: 6, culverin: 1 }), [], 2), [[112, 9, 43], [18, 18, 36, 36, 36, 36, 63, 36, 36]]);
  // В дыру идёт и конница: рыцари рубят пикинёра за стеной, он отвечает.
  assert.deepEqual(blows(force({ knights: 4, culverin: 1 }), force({ pikemen: 1 }), 1), [[112, 18, 22, 22], [13, 27, 27, 63, 22]]);
});

test('Ч10: издали из-за целой стены стрелки защитника бьют только по полкам, у которых есть огонь', () => {
  // Регулярная пехота в форте достаёт на 5, но по рыцарям с дистанции 5 не стреляет — бьёт одна пушка; с дистанции 3 — и она, на 21.
  assert.deepEqual(blows(force({ knights: 2 }), force({ regulars: 1 }), 1)[1].slice(0, 5), [13, 27, 27, 27, 21]);
});

test('Ч26: артиллерия бьёт по стене с края, где по ней бьёт одна пушка; пролом снимает укрытие и стоит форту уровня', () => {
  assert.equal(WALL, 100);
  // Форт 2, три пикинёра и две кулеврины: дуэль с пушками не выиграть — орудия бьют по стене, 112 и 112 против 200. Бой проигран, но форт теряет уровень.
  const edge = fight({ pikemen: 3, culverin: 2 }, {}, 2);
  assert.deepEqual([edge.won, edge.fell, edge.silenced], [false, 'breach', true]);
  // Четвёртый пикинёр — и дуэль выгоднее: обе пушки разбиты, стена цела.
  const duel = fight({ pikemen: 4, culverin: 2 }, {}, 2);
  assert.deepEqual([duel.won, duel.fell], [true, 'guns']);
  // Форт 1: пушка одна, по стене не бьют. Без артиллерии пролома нет.
  assert.equal(fight({ pikemen: 3, culverin: 3 }, { pikemen: 2 }, 1).fell, 'guns');
  assert.equal(fight({ arquebusiers: 10 }, {}, 1).fell, 'guns');
  // Одной артиллерии край не помогает: без строя по ней бьют все пушки.
  assert.deepEqual([fight({ culverin: 4 }, {}, 2).won, fight({ culverin: 4 }, {}, 2).silenced], [false, false]);
});

test('Ч27: пушки форта дальше дистанции 7 бьют вполсилы — и по всем, с огнём или без', () => {
  // Пушка бьёт лучника на 63, издали на 31: на дистанции 9 — вполсилы, с 7 — в полную.
  assert.deepEqual(blows(force({ bowmen: 2 }), [], 1)[1], [31, 63, 63]);
  // Рыцари без огня получают так же: 9 × (9 − 6) = 27 за выстрел, издали 13.
  assert.deepEqual(blows(force({ knights: 1 }), [], 1)[1], [13, 27, 27]);
});

test('Ч28: артиллерия атакующего бьёт по форту с дистанции 5 и ближе — по пушкам и по стене вдвое, и стена от неё не укрывает; тяжёлая стреляет через раунд', () => {
  // Конная артиллерия достаёт на 7, но по форту бьёт с дистанции 5, в пятом раунде: пушку на 5 × 7 × 2 = 70. Пушка до того бьёт алебардиста, а в пятом — её (Ч49).
  assert.deepEqual([blows(force({ halberdiers: 1, horseArtillery: 1 }), [], 1), fight({ halberdiers: 1, horseArtillery: 1 }, {}, 1).rounds], [[[70], [13, 27, 63]], 5]);
  // Кулеврина — на 112, но только в чётные раунды: в шестом, с дистанции 3.
  assert.deepEqual([blows(force({ pikemen: 3, culverin: 1 }), [], 1)[0], fight({ pikemen: 3, culverin: 1 }, {}, 1).rounds], [[112], 6]);
  // Потрёпанная кулеврина (сила 60) бьёт пушку на 33 — мало; вдвое — 67, пушка разбита.
  const worn = [...force({ pikemen: 3 }), ...force({ culverin: 1 }, 20)];
  assert.deepEqual([battle(worn, [], 1).won, blows(worn, [], 1)[0]], [true, [67]]);
});

test('Ч48: стрелковый огонь по пушке форта за целой стеной — 5, 4 и 2% при форте 1, 2 и 3; стрелки бьют по ней, когда больше не по кому', () => {
  assert.deepEqual(GUNPORT, { 1: 5, 2: 4, 3: 2 });
  // Гренадер бьёт пушку на 70, за стеной — на 3, 2 и 1; лучник навесом — не лучше: 21 × 5% = 1.
  assert.deepEqual([...[1, 2, 3].map((fort) => blows(force({ grenadiers: 12 }), [], fort)[0][0]), blows(force({ bowmen: 14 }), [], 1)[0][0]], [3, 2, 1, 1]);
  // Сперва гарнизон: аркебузиры бьют пикинёра за стеной (по 18), и только потом пушку (по 1).
  assert.deepEqual(blows(force({ arquebusiers: 8 }), force({ pikemen: 1 }), 1)[0].slice(0, 5), [18, 18, 18, 1, 1]);
  // Пустой форт 1 одни аркебузиры берут вдесятером, девять — нет; пушка разбита — стена пала.
  assert.deepEqual([fight({ arquebusiers: 9 }, {}, 1).won, fight({ arquebusiers: 10 }, {}, 1).won, fight({ arquebusiers: 10 }, {}, 1).fell], [false, true, 'guns']);
  // Без огня форт не взять вовсе.
  assert.ok(![1, 2, 3].some((fort) => fight({ pikemen: 12, knights: 12 }, {}, fort).won));
});

test('Ч49: любая пушка бьёт по любой цели — сперва по орудиям, которые ведут огонь, в поле потом по молчащим, потом по строю; пушки форта делят цели; от ружей тыл закрывает заслон', () => {
  // Пушка форта бьёт пикинёров, пока кулеврина молчит; та открыла огонь в шестом раунде — пушка отвечает ей: 63, заслон не спасает.
  assert.deepEqual(blows(force({ pikemen: 3, culverin: 1 }), [], 1)[1], [18, 36, 36, 63]);
  // Три пушки форта 3 бьют по трём пикинёрам, а не по одному.
  assert.deepEqual(tolls(fight({ pikemen: 3 }, {}, 3)), [50, 50, 50]);
  assert.deepEqual(blows(force({ pikemen: 3 }), [], 3)[1], [18, 18, 18, 36, 36, 36]);
  // Орудий без заслона пушки разбивают на подходе: две кулеврины у форта 2 не успевают выстрелить.
  assert.deepEqual([fight({ culverin: 2 }, {}, 2).won, blows(force({ culverin: 2 }), [], 2)], [false, [[], [31, 31, 63, 63]]]);
  // В поле так же: кулеврины бьют друг друга (по 56), а не пикинёров перед собой.
  assert.deepEqual([blows(force({ pikemen: 2, culverin: 1 }), force({ pikemen: 2, culverin: 1 }))[0][0], blows(force({ pikemen: 2, culverin: 1 }), force({ pikemen: 2, culverin: 1 }))[1][0]], [56, 56]);
  // От ружей заслон закрывает: ополченец разбит двумя залпами, а до лучника за ним третий и четвёртый аркебузир в этом раунде не достают.
  assert.deepEqual(blows(force({ arquebusiers: 3 }), force({ levies: 1, bowmen: 1 }))[0].slice(0, 4), blows(force({ arquebusiers: 4 }), force({ levies: 1, bowmen: 1 }))[0].slice(0, 4));
  assert.deepEqual(blows(force({ arquebusiers: 4 }), force({ levies: 1, bowmen: 1 }))[0].slice(0, 4), [19, 30, 30, 12]); // 12 — уже следующий раунд
});

test('Ч11: удар — сила × оценка × (9 − защита цели) / 100 без медалей, вниз до целого', () => {
  // Пикинёр бьёт пикинёра на 5 × (9 − 5) = 20; раненые бьют слабее — 12 при силе 60, 7 при силе 36.
  assert.deepEqual(blows(force({ pikemen: 1 }), force({ pikemen: 1 }))[0], [20, 12, 7, 4, 2]);
  const { won, rounds, losses } = fight({ pikemen: 3 }, { pikemen: 2 });
  assert.deepEqual([won, rounds, losses.map((l) => l.to)], [true, 5, [22, 32, 0, 50, 50]]);
});

test('Ч12: за целой стеной потери защитников от огня меньше на 10, 20 и 30% при форте 1, 2 и 3; укрытие держится, пока жива хоть одна пушка', () => {
  // Аркебузир бьёт пикинёра на 20, за стеной — на 18, 16 и 14.
  assert.deepEqual([1, 2, 3].map((fort) => blows(force({ arquebusiers: 8 }), force({ pikemen: 1 }), fort)[0][0]), [18, 16, 14]);
  // Форт 3: мушкетёры бьют пикинёра на 28 × 70% = 19, королевская артиллерия разбивает одну пушку (126) — дыра. Две пушки живы, и укрытие осталось: залп с места — 35 × 70% = 24.
  const [ours] = blows(force({ halberdiers: 3, musketeers: 4, royalArtillery: 1 }), force({ pikemen: 3 }), 3);
  assert.deepEqual([ours.slice(0, 5), ours.slice(7, 9)], [[19, 19, 19, 19, 126], [24, 24]]);
});

test('Ч13: строй по родам войск; выстрел достаётся первой ещё не разбитой цели, лишнее пропадает', () => {
  const order: RegimentKind[] = ['levies', 'pikemen', 'arquebusiers', 'bowmen', 'harquebusiers', 'knights', 'squires', 'horseArtillery', 'culverin'];
  const mixed = Object.fromEntries([...order].reverse().map((kind) => [kind, 1]));
  assert.deepEqual(fight({ levies: 1 }, mixed).losses.slice(1).map((l) => l.regiment), order.map((kind) => `${kind}-1`));
  // Три аркебузира бьют по 30: первый ополченец разбит двумя залпами, третий залп — уже по второму; лишние 10 не переходят.
  assert.deepEqual(tolls(battle(force({ arquebusiers: 3 }), force({ levies: 2 }), 0)).slice(3), [50, 50]);
  assert.equal(fight({ arquebusiers: 3 }, { levies: 2 }).rounds, 4);
});

test('Ч30: тыл — лучники и артиллерия: пока жив заслон, врукопашную их не достать, а артиллерия из-за него стреляет и вплотную', () => {
  // Потрёпанные рыцари пикинёра не одолеют — и лучник за ним цел; без пикинёра лучнику достаётся.
  const weak = force({ knights: 1 }, 40);
  assert.deepEqual([tolls(battle(weak, force({ pikemen: 1, bowmen: 1 }), 0)).at(-1), tolls(battle(weak, force({ bowmen: 1 }), 0)).at(-1)! > 0], [0, true]);
  // Кулеврина за пикинёром бьёт на 32 каждый раунд, пока он стоит; одна — только два залпа (Ч8).
  assert.ok(blows(force({ pikemen: 3 }), force({ pikemen: 1, culverin: 1 }))[1].filter((b) => b === 32).length > 2);
});

test('Ч31: прорыв — своих в заслоне больше, и лишняя конница проходит к тылу и бьёт его вдвое', () => {
  // Три оруженосца на два ополчения и кулеврину: первый — по кулеврине, 4 × (9 − 2) × 2 и разгон; двое — по ополчению, третий с фланга.
  assert.deepEqual(blows(force({ squires: 3 }), force({ levies: 2, culverin: 1 }))[0].slice(0, 3), [72, 31, 39]);
  // Двое на двоих — мимо не пройти.
  assert.deepEqual(blows(force({ squires: 2 }), force({ levies: 2, culverin: 1 }))[0].slice(0, 2), [31, 31]);
});

test('Ч32: в рукопашной полк бьёт встречного, лишний — с фланга на четверть сильнее', () => {
  const [ours, theirs] = blows(force({ pikemen: 3 }), force({ pikemen: 2 }));
  assert.deepEqual([ours.slice(0, 3), theirs.slice(0, 2)], [[20, 20, 25], [20, 20]]);
});

test('Ч33: стена пик — конница бьёт линейную пехоту на четверть слабее и без разгона, а получает от неё в полтора раза больше', () => {
  const [knight, pike] = blows(force({ knights: 1 }), force({ pikemen: 1 }));
  assert.deepEqual([knight[0], pike[0]], [18, 22]); // 6 × 4 × 0,75 и 5 × 3 × 1,5
});

test('Ч34: разгон — первая рукопашная конницы на 30% сильнее, копейной — вдвое; один раз за бой', () => {
  assert.equal(blows(force({ knights: 1 }), force({ levies: 1 }))[0][0], 72); // 6 × 6 × 2
  assert.deepEqual(blows(force({ squires: 1 }), force({ levies: 1 }))[0].slice(0, 2), [31, 16]); // 4 × 6 × 1,3; потом 24 при силе 70  // В поле — и по молчащим: лёгкая артиллерия (дальность 9) с дистанции 6 разбивает кулеврины (дальность 5), а не тратит залп на конницу перед ними.
  assert.deepEqual(blows(force({ lightArtillery: 2 }), force({ squires: 1, culverin: 2 }))[0].slice(0, 2), [56, 56]);
  // Случай из партии, Аяччо: 2 лёгкие артиллерии и 2 регулярные пехоты берут поле у 4 кулеврин с оруженосцами; обратно старая эпоха новую не берёт.
  const [ajaccio, back] = [fight({ lightArtillery: 2, regulars: 2 }, { culverin: 4, squires: 1 }), fight({ culverin: 4, squires: 1 }, { lightArtillery: 2, regulars: 2 })];
  assert.deepEqual([ajaccio.won, tolls(ajaccio).slice(0, 4), back.won], [true, [12, 0, 50, 0], false]);
});

test('Ч35: подход — по быстрым («ход» от 6) в поле на дистанциях 4 и 2 не стреляют; заслон в броске тыл не закрывает', () => {
  // Лучник по рыцарям («ход» 4) стреляет дважды на подходе, по оруженосцам («ход» 6) — только вплотную.
  const shots = (kind: RegimentKind): number => blows(force({ [kind]: 1 }), force({ bowmen: 1 }))[1].length;
  assert.deepEqual([shots('knights'), shots('squires')], [3, 2]);
  assert.deepEqual([fight({ knights: 1 }, { bowmen: 1 }).rounds, fight({ squires: 1 }, { bowmen: 1 }).rounds], [4, 5]);  // Пока весь заслон в броске, тыл за ним ружьям открыт: регулярная пехота с дистанции 4 бьёт кулеврину за оруженосцами, 7 × (9 − 2) = 49; за пикинёрами — не достаёт.
  assert.deepEqual([blows(force({ regulars: 1 }), force({ squires: 1, culverin: 1 }))[0][0], blows(force({ regulars: 1 }), force({ pikemen: 1, culverin: 1 }))[0][0]], [49, 28]);
});

test('Ч36: рассыпной строй — огонь по лёгкой пехоте с ружьём слабее на треть; по ополчению — в полную силу', () => {
  // Кулеврина бьёт пикинёра на 32; каливермена с той же защитой — на 21.
  assert.deepEqual([blows(force({ pikemen: 1 }), force({ culverin: 1 }))[1][0], blows(force({ calivermen: 1 }), force({ culverin: 1 }))[1][0]], [32, 21]);
  assert.equal(blows(force({ levies: 1 }), force({ arquebusiers: 1 }))[1][0], 37);
});

test('Ч37: залп с места — тяжёлая пехота защитника, а у атакующего со второго залпа, стреляет на четверть сильнее', () => {
  assert.deepEqual([blows(force({ pikemen: 1 }), force({ arquebusiers: 1 }))[1][0], blows(force({ arquebusiers: 1 }), force({ pikemen: 1 }))[0].slice(0, 2)], [25, [20, 25]]);
});

test('Ч38: навесом — лучников, гренадеров и гвардию стена не ослабляет; лучники лат не пробивают', () => {
  // Гренадер бьёт алебардиста за стеной форта 2 на 30, как без стены; регулярная пехота — на 16 вместо 21.
  assert.deepEqual([blows(force({ grenadiers: 3 }), force({ halberdiers: 1 }), 2)[0][0], blows(force({ regulars: 3 }), force({ halberdiers: 1 }), 2)[0][0]], [30, 16]);
  // По защите 5 и выше лук бьёт вполсилы: пикинёра на 6, ополчение на 18.
  assert.deepEqual([blows(force({ bowmen: 1 }), force({ pikemen: 1 }))[0][0], blows(force({ bowmen: 1 }), force({ levies: 1 }))[0][0]], [6, 18]);
});

test('Ч39: на скаку — огонь по лёгкой коннице вдвое слабее', () => {
  // Пушка форта бьёт оруженосцев на 22 вместо 45, издали — на 11.
  assert.deepEqual(blows(force({ squires: 1 }), [], 1)[1], [11, 22, 22]);
});

test('Ч40: залп и сабли — тяжёлая конница в первой сшибке бьёт огнём и клинком сразу; кираса — в рукопашной теряет на четверть меньше', () => {
  // Рейтары: залп на 12 с дистанции 2, потом (6 + 2) × 6 × 1,3 = 62. Ополчение по ним — 3 × 4 × 0,75 = 9, при силе 76 — 6.
  assert.deepEqual(blows(force({ harquebusiers: 1 }), force({ levies: 1 }))[0], [12, 62]);
  assert.equal(blows(force({ harquebusiers: 1 }), force({ levies: 2 }))[1][0], 6);
});

test('Ч41: картечь — лёгкая артиллерия с дистанции 3 и ближе бьёт в полтора раза сильнее', () => {
  assert.deepEqual(blows(force({ horseArtillery: 1 }), force({ levies: 3 }))[0].slice(0, 3), [30, 30, 45]);
});

test('Ч42: прислуга под саблями — конница бьёт орудие вдвое, а оно ей в рукопашной не отвечает', () => {
  // Оруженосец по кулеврине: 4 × 7 × 1,3 × 2 = 72; та — ни выстрела (Ч35), ни удара.
  assert.deepEqual(blows(force({ squires: 1 }), force({ culverin: 1 })), [[72], []]);
});

test('Ч43: толпа — дубинщики бьют на десятую сильнее за каждый свой полк дубинщиков рядом, не больше трёх', () => {
  const first = (n: number): number => blows(force({ clubmen: n }), force({ pikemen: n }))[0][0]!;
  assert.deepEqual([1, 2, 3, 4, 5].map(first), [16, 17, 19, 20, 20]);
});

test('Ч44: земля — преобладающая местность области; лес, холмы, горы и болото меняют бой в поле', () => {
  // Области 1–4: лес, холмы, горы, болото — по три клетки из четырёх; в пятой леса половина — она открытая.
  const { board } = createGame({ ...GRID, cells: ['FFhbMMww', 'FgbgMgw.', 'FFgggggg', 'gggggggg'] }, { powers: ['portugal'], modules: { politics: { powers: { portugal: { provinces: [1] } } } } }, 1);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((p) => groundOf(board, p)), ['forest', 'hills', 'mountains', 'swamp', 'open', 'open']);
  const first = (ours: Force, theirs: Force, ground: Field['ground'], side = 0): number => blows(force(ours), force(theirs), 0, { ground })[side]![0]!;
  // Пикинёр атакующего бьёт пикинёра на 20; в холмах на 17, в болоте на 16, в горах на 14.
  assert.deepEqual((['open', 'forest', 'hills', 'swamp', 'mountains'] as const).map((g) => first({ pikemen: 1 }, { pikemen: 1 }, g)), [20, 20, 17, 16, 14]);
  // Рыцарь по ополчению с разгона — 72; в лесу без разгона 36 × 0,6 = 21, в горах 36 × 0,7 × 0,5 = 12, в болоте 36 × 0,8 × 0,5 = 14.
  assert.deepEqual((['open', 'forest', 'mountains', 'swamp'] as const).map((g) => first({ knights: 1 }, { levies: 1 }, g)), [72, 21, 12, 14]);
  // Лес: огонь на 30% слабее, раунда на дистанции 6 нет, по быстрым стреляют и на подходе.
  assert.deepEqual([first({ pikemen: 1 }, { arquebusiers: 1 }, 'open', 1), first({ pikemen: 1 }, { arquebusiers: 1 }, 'forest', 1)], [25, 17]);
  assert.deepEqual([fight({ pikemen: 1 }, { pikemen: 1 }).rounds, battle(force({ pikemen: 1 }), force({ pikemen: 1 }), 0, 'royal', undefined, { ground: 'forest' }).rounds], [8, 7]);
  assert.ok(blows(force({ squires: 1 }), force({ bowmen: 1 }), 0, { ground: 'forest' })[1].length > blows(force({ squires: 1 }), force({ bowmen: 1 }))[1].length);
  // Холмы: стрелки защитника достают на 1 дальше — аркебузир стреляет уже с дистанции 4 и разбивает пикинёра на раунд раньше.
  assert.deepEqual([fight({ pikemen: 1 }, { arquebusiers: 1 }).rounds, battle(force({ pikemen: 1 }), force({ arquebusiers: 1 }), 0, 'royal', undefined, { ground: 'hills' }).rounds], [4, 3]);
  // Болото: пушки атакующего вдвое слабее — конная артиллерия бьёт ополчение на 30 × 0,8 × 0,5 = 12.
  assert.equal(first({ horseArtillery: 1 }, { levies: 3 }, 'swamp'), 12);
  // У форта земля не в счёт.
  assert.deepEqual(blows(force({ pikemen: 3 }), [], 1, { ground: 'mountains' }), blows(force({ pikemen: 3 }), [], 1));
});

test('Ч45: высадка с моря — первые четыре раунда атакующий на 10% слабее, разгона нет', () => {
  // С моря — когда по суше не граничит ни одна область армии: из первой в третью — да, из второй или вместе с ней — нет.
  const { board } = createGame(GRID, { powers: ['portugal'], modules: { politics: { powers: { portugal: { provinces: [1] } } } } }, 1);
  assert.deepEqual([[1], [2], [1, 2]].map((from) => fieldOf(board, 3, from.map((province) => ({ province })))), [{ landing: true }, {}, {}]);
  // Пикинёр по ополчению: 27 вместо 30 в первой рукопашной (раунд 4), дальше — как обычно.
  assert.deepEqual([blows(force({ pikemen: 1 }), force({ levies: 1 }), 0, { landing: true })[0].slice(0, 2), blows(force({ pikemen: 1 }), force({ levies: 1 }))[0]], [[27, 22], [30, 22]]);
  assert.equal(blows(force({ knights: 1 }), force({ levies: 1 }), 0, { landing: true })[0][0], 32); // 36 × 0,9 вместо 72
});

test('Ч14: стороны бьют одновременно, силой на начало раунда', () => {
  const [a, b] = tolls(fight({ pikemen: 1 }, { pikemen: 1 }));
  assert.equal(a, b);
  assert.deepEqual(tolls(fight({ culverin: 1 }, { culverin: 1 })), [50, 50]);
});

test('Ч15: тяжёлая артиллерия атакующего стреляет через раунд со второго, у защитника — каждый раунд', () => {
  // Дистанция 5 — пятый раунд: атакующий ждёт шестого.
  assert.deepEqual([fight({ culverin: 5 }, {}, 1).won, fight({ culverin: 5 }, {}, 1).rounds], [true, 6]);
  // Защитник стреляет и в пятом: четыре лучника кончились на раунд раньше.
  assert.deepEqual([fight({ bowmen: 4 }, { culverin: 1 }, 1).rounds, fight({ bowmen: 4 }, {}, 1).rounds], [6, 7]);
});

test('Ч16: разбитый не бьёт, и по нему не бьют; пришедший разбитым не участвует', () => {
  const { losses, won } = battle([...force({ pikemen: 2 }), { id: 'weak', kind: 'levies', losses: 50, points: 0 }], [...force({ levies: 1 }), { id: 'hurt', kind: 'knights', losses: 75, points: 0 }], 0);
  assert.deepEqual([won, losses.map((l) => l.regiment)], [true, ['pikemen-1', 'pikemen-2', 'levies-1']]);
  // Разбитые в бою остаются на 50: дальше в них не попадают.
  assert.ok(tolls(fight({ bowmen: 9 }, { levies: 3 })).every((n) => n <= 50));
});

test('Ч17: удар гуляет на 30% вокруг среднего, изредка слабый или меткий; случай — только от состояния потока', () => {
  const { roll, luck } = diceOf(new Rng(1));
  const seen = (blow: number): Set<number> => new Set(Array.from({ length: 2000 }, () => roll(blow, true)));
  // Целый полк бьёт на 7 — выходит 5–9; раненый на 3 — 2–4. Слабый удар — половина, меткий — полтора.
  assert.deepEqual([...seen(7)].sort((a, b) => a - b), [4, 5, 6, 7, 8, 9, 11]);
  assert.deepEqual([...seen(3)].sort((a, b) => a - b), [2, 3, 4, 5]);
  assert.deepEqual([roll(0, true), roll(1, false) >= 1], [0, true]);
  const { strong, weak } = luck.attacker;
  assert.ok(strong > 300 && strong < 500 && weak > 300 && weak < 500, `${strong}, ${weak}`);
  const mean = Array.from({ length: 5000 }, () => roll(100, true)).reduce((a, b) => a + b, 0) / 5000;
  assert.ok(Math.abs(mean - 100) < 2); // в среднем бой прежний
});

test('Ч17: равный бой решает случай, перевес — нет; тот же поток — тот же бой', () => {
  const share = (ours: Force, theirs: Force): number => Array.from({ length: 200 }, (_, i) => battle(force(ours), force(theirs), 0, 'royal', diceOf(new Rng(i)).roll).won).filter(Boolean).length / 200;
  assert.ok(share({ pikemen: 5 }, { pikemen: 3 }) > 0.97);
  assert.ok(share({ pikemen: 3 }, { pikemen: 5 }) < 0.03);
  const even = share({ pikemen: 4 }, { pikemen: 4 });
  assert.ok(even > 0.2 && even < 0.8, String(even));
  const armies = deepFreeze([force({ bowmen: 7, pikemen: 3 }), force({ pikemen: 2, arquebusiers: 2 })]);
  const once = (): BattleResult => battle(armies[0]!, armies[1]!, 1, 'royal', diceOf(new Rng(7)).roll);
  assert.deepEqual(once(), once());
  assert.deepEqual(battle(armies[0]!, armies[1]!, 1), battle(armies[0]!, armies[1]!, 1)); // без случая — средний исход
});

test('Ч18: бой кончается, когда некому биться или вышли раунды; атакующий победил, если остался один', () => {
  assert.deepEqual(fight({ levies: 1 }), { won: true, rounds: 0, losses: [{ regiment: 'levies-1', from: 0, to: 0 }], reserve: [], silenced: false, bloody: false });
  assert.equal(fight({ pikemen: 1 }, { pikemen: 1 }).won, false); // раунды вышли, оба стоят
  assert.deepEqual([fight({ culverin: 1 }, { culverin: 1 }).won, fight({ culverin: 1 }, { culverin: 1 }).rounds], [false, 2]); // разбиты оба
  assert.deepEqual([fight({ bowmen: 1 }, {}, 1).won, fight({ bowmen: 1 }, {}, 1).rounds], [false, 4]);
});

test('Ч47: в бою не больше десяти полков стороны, остальные ждут в запасе и целы; пушки форта не в счёт', () => {
  const ten = fight({ pikemen: 10 }, { pikemen: 5 });
  const many = fight({ pikemen: 14 }, { pikemen: 5 });
  assert.deepEqual([ten.reserve, many.reserve], [[], [11, 12, 13, 14].map((n) => `pikemen-${n}`)]);
  assert.deepEqual([many.won, many.rounds, many.losses.slice(0, 10), many.losses.slice(14)], [ten.won, ten.rounds, ten.losses.slice(0, 10), ten.losses.slice(10)]); // толпа не сильнее десяти
  assert.ok(many.losses.slice(10, 14).every((l) => l.from === l.to));
  // Десять защитников разбиты — область взята, сколько бы ни ждало за ними.
  const crowd = fight({ guards: 10 }, { levies: 14 });
  assert.deepEqual([crowd.won, crowd.reserve.length], [true, 4]);
  // С пределом 12 выходят двенадцать.
  assert.equal(battle(force({ pikemen: 14 }), force({ pikemen: 5 }), 0, 'royal', undefined, { limits: { attacker: 12, defender: 10 } }).reserve.length, 2);
});

test('Ч47: в бой идут сильнейшие, орудиям — не больше половины мест, пока есть кому стоять рядом', () => {
  const sent = (kinds: Force, losses = 0): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const { kind } of deployed(force(kinds, losses), 10)) out[kind] = (out[kind] ?? 0) + 1;
    return out;
  };
  assert.deepEqual(sent({ culverin: 8, pikemen: 8 }), { culverin: 5, pikemen: 5 });
  assert.deepEqual(sent({ culverin: 2, levies: 6, pikemen: 5, knights: 3 }), { culverin: 2, pikemen: 5, knights: 3 });
  assert.deepEqual(sent({ culverin: 12, pikemen: 2 }), { culverin: 8, pikemen: 2 });
  // Раненый уступает целому, разбитый места не занимает.
  const tired = [...force({ knights: 1 }, 40), ...force({ pikemen: 10 })];
  assert.ok(!deployed(tired, 10).some((f) => f.kind === 'knights'));
  assert.equal(deployed([...force({ knights: 5 }, 50), ...force({ pikemen: 10 })], 10).length, 10);
});

test('Г28: в форте столько пушек, какой у него уровень, и в каждом бою они целы', () => {
  assert.deepEqual(GUNS.royal, { fire: 9, range: 9, armor: 2 });
  // Пушка разбивает лучника за два раунда издали и за один вблизи: трёх лучников одна пушка — к шестому, три — к четвёртому.
  assert.deepEqual([1, 2, 3].map((fort) => fight({ bowmen: 3 }, {}, fort).rounds), [6, 5, 4]);
  assert.deepEqual([fight({ pikemen: 3, culverin: 1 }, {}, 1).silenced, fight({ bowmen: 3 }, {}, 1).silenced, fight({ bowmen: 7 }).silenced], [true, false, false]);
});

test('таблица раздела 2: свойства полков эпохи 1', () => {
  const rows = Object.values(REGIMENTS).slice(0, 7).map((r) => [r.arm, r.fire, r.melee, r.range, r.armor, r.speed]);
  assert.deepEqual(rows, [
    ['lightInfantry', 0, 3, 1, 3, 3], ['lineInfantry', 0, 5, 1, 5, 3], ['heavyInfantry', 5, 1, 3, 3, 2], ['archers', 3, 1, 4, 2, 3],
    ['lightCavalry', 0, 4, 1, 4, 6], ['lanceCavalry', 0, 6, 1, 6, 4], ['heavyArtillery', 8, 1, 5, 2, 2],
  ]);
});

test('таблица раздела 5: сколько полков эпохи 1 берут форт уровня 1', () => {
  const least = (theirs: Force, army: (n: number) => Force): number => Array.from({ length: 30 }, (_, i) => i + 1).find((n) => fight(army(n), theirs, 1).won) ?? 0;
  const rows = ([{}, { pikemen: 2 }, { pikemen: 2, arquebusiers: 2 }] as Force[]).map((theirs) => [
    least(theirs, (pikemen) => ({ pikemen, culverin: 1 })), least(theirs, (pikemen) => ({ pikemen, culverin: 2 })), least(theirs, (arquebusiers) => ({ arquebusiers })), least(theirs, (bowmen) => ({ bowmen })),
    least(theirs, (pikemen) => ({ pikemen })), least(theirs, (knights) => ({ knights })),
  ]);
  // 0 — не взять: одних аркебузиров на гарнизон нужно 11 и 12, лучников — от 14, а в бою десять (Ч47); без огня — никогда (Ч9).
  assert.deepEqual(rows, [[2, 2, 10, 0, 0, 0], [4, 3, 0, 0, 0, 0], [7, 6, 0, 0, 0, 0]]);
});

