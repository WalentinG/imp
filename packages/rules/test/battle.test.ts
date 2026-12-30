// Расчёт боя: правила Ч7–Ч18, Ч25–Ч28 и Г28 свода «Армия и бой», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD_ROUNDS, GUNS, REGIMENTS, SIEGE_ROUNDS, WALL, type RegimentKind } from '../src/content/index.ts';
import { deepFreeze } from '../src/engine/index.ts';
import { Rng, diceOf } from '../src/modules/army/api.ts';
import { battle, type BattleResult, type Fighter } from '../src/modules/army/battle.ts';

type Force = Partial<Record<RegimentKind, number>>;
/** Армия: force({ bowmen: 3 }) — с потерями, если сказано. */
const force = (kinds: Force, losses = 0): Fighter[] =>
  Object.entries(kinds).flatMap(([kind, n]) => Array.from({ length: n! }, (_, i) => ({ id: `${kind}-${i + 1}`, kind: kind as RegimentKind, losses, points: 0 })));
const fight = (ours: Force, theirs: Force = {}, fort = 0): BattleResult => battle(force(ours), force(theirs), fort);
const tolls = (result: BattleResult): number[] => result.losses.map((l) => l.to);

test('Ч7: под стенами дистанции 13, 11, 9, 7, 5, 3 и четыре раунда на 1; в поле 6, 3 и шесть на 1', () => {
  assert.deepEqual([SIEGE_ROUNDS, FIELD_ROUNDS], [[13, 11, 9, 7, 5, 3, 1, 1, 1, 1], [6, 3, 1, 1, 1, 1, 1, 1]]);
  // Никто никого не одолел: раунды вышли.
  assert.equal(fight({ knights: 9 }, { knights: 1 }, 1).rounds, 10);
  assert.equal(fight({ pikemen: 1 }, { pikemen: 1 }).rounds, 8);
  // Лучники с дальностью 4 достают на 3 — во втором раунде поля и в шестом под стенами.
  assert.deepEqual([fight({ bowmen: 3 }, { levies: 1 }).rounds, fight({ bowmen: 7 }, {}, 1).rounds], [2, 6]);
});

test('Ч8: огонь — если достаёт дальность; на дистанции 1 — большее из огня и рукопашной, артиллерия — только рукопашная', () => {
  assert.equal(fight({ pikemen: 2 }, { levies: 1 }).rounds, 3); // дальность 1
  assert.equal(fight({ arquebusiers: 2 }, { levies: 1 }).rounds, 2); // дальность 3
  // Аркебузир бьёт оруженосцев огнём на 25 и на дистанции 3, и на 1.
  assert.equal(fight({ arquebusiers: 1 }, { squires: 1 }).rounds, 3);
  // Кулеврина: 40 огнём, дальше рукопашной по 5, 4 и 4.
  const cannon = fight({ squires: 1 }, { culverin: 1 });
  assert.deepEqual([cannon.won, cannon.rounds], [false, 5]);
});

test('Ч9: пока цела хоть одна пушка, конница и артиллерия врукопашную не бьются, а на дистанции 1 стреляют все, у кого есть огонь', () => {
  const blind = fight({ knights: 9 }, { knights: 1 }, 1);
  assert.deepEqual([blind.won, blind.silenced, tolls(blind).at(-1)], [false, false, 0]);
  // Четвёртый лучник добивает пушку на дистанции 1 — огнём, в седьмом раунде.
  const { won, rounds } = fight({ bowmen: 4 }, {}, 1);
  assert.deepEqual([won, rounds], [true, 7]);
});

test('Ч10: издали из-за целой стены бьют только по полкам, у которых есть огонь', () => {
  // До дистанции 3 пушка занята лучниками и разбивает двоих; на дистанции 3 бьёт первого в строю — ополчение.
  const hit = fight({ levies: 1, bowmen: 7 }, {}, 1);
  assert.deepEqual([hit.rounds, tolls(hit)], [6, [50, 50, 50, 0, 0, 0, 0, 0]]);
});

test('Ч25: пехота штурмует целую стену рукопашной в полную силу — сперва пушки, потом защитников; те встречают её так же', () => {
  // Пикинёр бьёт пушку на 35, за стеной на 31: двое снимают пушку форта 1 в первом же раунде на дистанции 1.
  const storm = fight({ pikemen: 3 }, {}, 1);
  assert.deepEqual([storm.won, storm.rounds, storm.silenced, storm.fell], [true, 7, true, 'storm']);
  assert.ok(!fight({ pikemen: 1 }, {}, 1).won);
  // Конница стену не берёт, сколько бы её ни было.
  assert.ok(!fight({ knights: 9 }, {}, 1).won);
  // Защитники на стене: пятеро пикинёров против двух за фортом — мало, шестеро берут.
  assert.deepEqual([fight({ pikemen: 3 }, { pikemen: 2 }, 1).won, fight({ pikemen: 6 }, { pikemen: 2 }, 1).won], [false, true]);
});

test('Ч26: артиллерия бьёт по стене с края, где её достаёт одна пушка; пролом снимает укрытие, пускает конницу и стоит форту уровня', () => {
  assert.equal(WALL, 100);
  // Форт 3: в дуэли три пушки разбивают королевскую артиллерию раньше, чем она их; у края её достаёт одна — и стена проломлена, рыцари входят.
  const edge = fight({ knights: 4, royalArtillery: 3 }, {}, 3);
  assert.deepEqual([edge.won, edge.fell, edge.silenced], [true, 'breach', true]);
  // Форт 1: пушка одна, дуэль выгоднее — по стене не бьют.
  assert.notEqual(fight({ pikemen: 3, culverin: 3 }, { pikemen: 2 }, 1).fell, 'breach');
  // Без артиллерии пролома нет.
  assert.equal(fight({ pikemen: 6 }, {}, 2).fell, 'storm');
  assert.equal(fight({ bowmen: 7 }, {}, 1).fell, 'guns');
});

test('Ч27: пушки форта дальше дистанции 5 бьют вполсилы; с дистанции 3 защитники бьют по всем', () => {
  // Пушка бьёт лучника на 63, издали на 31: на дистанциях 9 и 7 разбит один, на 5 — второй.
  assert.deepEqual(tolls(fight({ bowmen: 2 }, {}, 1)), [50, 50]);
  assert.equal(fight({ bowmen: 2 }, {}, 1).rounds, 5);
  assert.equal(fight({ bowmen: 1 }, {}, 1).rounds, 4);
  // Оруженосцы без огня получают с дистанции 3: 9 × (9 − 4) = 45 за выстрел.
  assert.deepEqual(tolls(fight({ squires: 1 }, {}, 1)), [50]);
  assert.equal(fight({ squires: 1 }, {}, 1).rounds, 7);
});

test('Ч28: тяжёлая артиллерия атакующего бьёт по пушкам форта и по стене вдвое, и стена от неё не укрывает', () => {
  // Потрёпанная кулеврина (сила 60) бьёт пушку на 33 — за стеной было бы 30, мало; вдвое и без укрытия — 67, пушка разбита.
  const one = battle([...force({ bowmen: 3 }), ...force({ culverin: 1 }, 20)], [], 1);
  assert.deepEqual([one.won, one.rounds], [true, 6]);
});

test('Ч11: удар — сила × оценка × (9 − защита цели) / 100 без медалей, вниз до целого', () => {
  // Пример 2 свода: 20 за удар; раненые бьют слабее — 4 при силе 20 и 2 при силе 12.
  const { won, rounds, losses } = fight({ pikemen: 3 }, { pikemen: 2 });
  assert.deepEqual([won, rounds, losses.map((l) => l.to)], [true, 5, [50, 2, 0, 50, 50]]);
});

test('Ч12: за целой стеной потери пушек и защитников меньше на 10, 20 и 30% при форте 1, 2 и 3', () => {
  // Лучник бьёт пушку на 21, за стеной на 18, 16 и 14: нужно 3, 4 и 4 попадания. До раунда 6 пушки разбивают двоих, четверых и шестерых.
  for (const [fort, need] of [[1, 3 + 2], [2, 8 + 4], [3, 12 + 6]] as const) {
    assert.equal(fight({ bowmen: need }, {}, fort).rounds, 6);
    assert.ok(fight({ bowmen: need - 1 }, {}, fort).rounds > 6);
  }
  // Полкам за стеной тоже легче: удар аркебузира — 18, а не 20.
  assert.equal(fight({ arquebusiers: 8 }, { pikemen: 1 }, 1).rounds, 6);
});

test('Ч13: строй по родам войск; удар достаётся первой ещё не разбитой цели, лишнее пропадает', () => {
  const order: RegimentKind[] = ['levies', 'pikemen', 'arquebusiers', 'bowmen', 'harquebusiers', 'knights', 'squires', 'horseArtillery', 'culverin'];
  const mixed = Object.fromEntries([...order].reverse().map((kind) => [kind, 1]));
  assert.deepEqual(fight({ levies: 1 }, mixed).losses.slice(1).map((l) => l.regiment), order.map((kind) => `${kind}-1`));
  // Три удара рыцарей по 36 — это 108, но на двух ополченцев их мало: лишние 22 с первого на второго не переходят.
  assert.equal(fight({ knights: 3 }, { levies: 2 }).rounds, 4);
  assert.equal(fight({ knights: 4 }, { levies: 2 }).rounds, 3);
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
  assert.deepEqual(fight({ levies: 1 }), { won: true, rounds: 0, losses: [{ regiment: 'levies-1', from: 0, to: 0 }], silenced: false, bloody: false });
  assert.equal(fight({ pikemen: 1 }, { pikemen: 1 }).won, false); // раунды вышли, оба стоят
  assert.deepEqual([fight({ culverin: 1 }, { culverin: 1 }).won, fight({ culverin: 1 }, { culverin: 1 }).rounds], [false, 2]); // разбиты оба
  assert.deepEqual([fight({ bowmen: 1 }, {}, 1).won, fight({ bowmen: 1 }, {}, 1).rounds], [false, 4]);
});

test('Г28: в форте столько пушек, какой у него уровень, и в каждом бою они целы', () => {
  assert.deepEqual(GUNS.royal, { fire: 9, range: 9, armor: 2 });
  // Пушка разбивает лучника за два раунда издали и за один вблизи: трёх лучников одна пушка — к шестому, три — к четвёртому.
  assert.deepEqual([1, 2, 3].map((fort) => fight({ bowmen: 3 }, {}, fort).rounds), [6, 5, 4]);
  assert.deepEqual([fight({ bowmen: 7 }, {}, 1).silenced, fight({ bowmen: 3 }, {}, 1).silenced, fight({ bowmen: 7 }).silenced], [true, false, false]);
});

test('таблица раздела 2: свойства полков эпохи 1', () => {
  const rows = Object.values(REGIMENTS).slice(0, 7).map((r) => [r.arm, r.fire, r.melee, r.range, r.armor, r.speed]);
  assert.deepEqual(rows, [
    ['lightInfantry', 0, 3, 1, 3, 3], ['lineInfantry', 0, 5, 1, 5, 3], ['heavyInfantry', 5, 1, 3, 3, 2], ['archers', 3, 1, 4, 2, 3],
    ['lightCavalry', 0, 4, 1, 4, 6], ['lanceCavalry', 0, 6, 1, 6, 4], ['heavyArtillery', 8, 1, 5, 2, 2],
  ]);
});

test('таблица раздела 5: сколько полков эпохи 1 берут форт уровня 1', () => {
  const least = (theirs: Force, army: (n: number) => Force): number => Array.from({ length: 20 }, (_, i) => i + 1).find((n) => fight(army(n), theirs, 1).won)!;
  const rows = ([{}, { pikemen: 2 }, { pikemen: 2, arquebusiers: 2 }] as Force[]).map((theirs) => [
    least(theirs, (bowmen) => ({ bowmen })), least(theirs, (bowmen) => ({ bowmen, pikemen: 3 })), least(theirs, (arquebusiers) => ({ arquebusiers })), least(theirs, (pikemen) => ({ pikemen })),
  ]);
  assert.deepEqual(rows, [[4, 1, 4, 2], [7, 3, 5, 4], [9, 6, 8, 7]]);
});
