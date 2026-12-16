// Морской бой: правила Щ27–Щ32 свода «Флот», пример раздела 5 и таблица раздела 12. Часть 8б, пункт 3.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ShipKind } from '../src/content/index.ts';
import { battle, blow, distances, line, speedOf, reachOf, type Combatant } from '../src/modules/navy/battle.ts';

const ship = (kind: ShipKind, damage = 0, medals = 0, id: string = kind): Combatant => ({ id, kind, damage, medals });
const fleet = (kind: ShipKind, n: number): Combatant[] => Array.from({ length: n }, (_, i) => ship(kind, 0, 0, `${kind}-${i + 1}`));
const kinds = (ships: Combatant[], order: number[]): string[] => order.map((i) => ships[i]!.id);

test('Щ27: бой идёт раундами на дистанциях 7, 6, 5 по разу и потом восемь раундов на 4; бьёт корабль с дальностью не меньше дистанции', () => {
  assert.deepEqual(distances(fleet('sloop', 1), fleet('sloop', 1)), [7, 6, 5, 4, 4, 4, 4, 4, 4, 4, 4]);
  assert.equal(battle(fleet('sloop', 1), fleet('sloop', 1)).rounds, 11); // никто не потоплен: играны все раунды
  // Рейдер достаёт на 7, каракка на 4: пока он бьёт издали, она молчит.
  const far = battle([ship('raider')], [ship('carrack')]);
  assert.deepEqual([far.rounds, far.a, far.b], [5, [0], [100]]);
  // Дальность 4 против дистанции 5: оба молчат, повреждений в первых трёх раундах нет.
  assert.deepEqual(battle(fleet('sloop', 1), fleet('sloop', 1)).a, battle(fleet('sloop', 1), fleet('sloop', 1)).b);
});

test('Щ28: флот, который и быстрее, и достаёт дальше, держит дистанции 7, 6 и 5 по два раунда', () => {
  const doubled = [7, 7, 6, 6, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4];
  assert.deepEqual(distances([ship('raider')], [ship('carrack')]), doubled);
  assert.deepEqual(distances([ship('carrack')], [ship('raider')]), doubled); // порядок сторон не важен
  assert.deepEqual(distances([ship('ironclad')], [ship('shipOfTheLine')]), doubled);
  // Только быстрее: шлюп быстрее каракки, но дальность та же.
  assert.equal(distances([ship('sloop')], [ship('carrack')]).length, 11);
  // Только дальше: ост-индский корабль (дальность 5) медленнее шлюпа (4).
  assert.equal(distances([ship('indiaman')], [ship('sloop')]).length, 11);
  // Флот берёт скорость самого медленного, дальность — самого дальнобойного.
  const mixed = [ship('frigate'), ship('galleon')];
  assert.deepEqual([speedOf(mixed), reachOf(mixed)], [2, 5]);
  assert.equal(distances(mixed, [ship('carrack')]).length, 11); // не быстрее: скорость 2 против 3
  assert.equal(distances([ship('frigate')], [ship('carrack')]).length, 14);
});

test('Щ29: удар = огонь × целость × (10 + медали) × уязвимость цели / (1000 × корпус цели), вниз до целого', () => {
  assert.equal(blow(ship('sloop'), 0, ship('galleon')), 6); // 4 × 100 × 10 × 85 / 50 000 = 6,8
  assert.equal(blow(ship('galleon'), 0, ship('sloop')), 26); // 7 × 100 × 10 × 95 / 25 000 = 26,6
  assert.equal(blow(ship('galleon'), 50, ship('sloop')), 13); // цел наполовину — бьёт вдвое слабее: 13,3
  assert.equal(blow(ship('sloop', 0, 4), 0, ship('galleon')), 9); // четыре медали: 4 × 100 × 14 × 85 / 50 000 = 9,52
  assert.equal(blow(ship('sloop'), 100, ship('galleon')), 0);
  assert.equal(blow(ship('galleon'), 0, ship('ironclad')), 5); // у броненосца уязвимость 45: 7 × 100 × 10 × 45 / 60 000 = 5,25
});

test('Щ30: строй — боевые, быстрые, купцы; новые виды раньше старых, внутри вида — кто раньше построен', () => {
  const ships = [ship('carrack', 0, 0, 'c1'), ship('galleon', 0, 0, 'g1'), ship('sloop', 0, 0, 's1'), ship('ironclad', 0, 0, 'i1'), ship('galleon', 0, 0, 'g2'), ship('frigate', 0, 0, 'f1'), ship('trader', 0, 0, 't1'), ship('shipOfTheLine', 0, 0, 'l1')];
  assert.deepEqual(kinds(ships, line(ships)), ['i1', 'l1', 'g1', 'g2', 'f1', 's1', 't1', 'c1']);
});

test('Щ30: корабль бьёт по первой цели в строю, которую в этом раунде ещё не потопили; лишнее пропадает', () => {
  // Два галеона против шлюпа с уроном 99 и каракки. Первый галеон топит шлюп, и избыток не переходит на каракку;
  // второй бьёт уже по каракке. Вся каракка потоплена за три раунда на дистанции 4, а не за два.
  const result = battle([ship('galleon', 0, 0, 'g1'), ship('galleon', 0, 0, 'g2')], [ship('sloop', 99), ship('carrack')]);
  assert.deepEqual([result.rounds, result.b], [6, [100, 100]]); // три тихих раунда и три на четвёрке
  assert.deepEqual(result.a, [5, 0]);
});

test('Щ31: обе стороны бьют одновременно, силой на начало раунда, и случайности нет', () => {
  // Равные флоты кончают равно: стрелять первым никому не дано.
  const [x, y] = [fleet('sloop', 3), fleet('sloop', 3)];
  const sym = battle(x, y);
  assert.deepEqual(sym.a, sym.b);
  assert.deepEqual(sym.a, [100, 100, 15]);
  // Бой зеркален: стороны можно поменять, итог тот же.
  const [a, b] = [[ship('frigate'), ship('galleon', 20)], [ship('trader'), ship('galleon', 0, 2)]];
  const forward = battle(a!, b!);
  const back = battle(b!, a!);
  assert.deepEqual([forward.a, forward.b, forward.rounds], [back.b, back.a, back.rounds]);
  assert.deepEqual(battle(a!, b!), forward); // и повторяется
});

test('Щ32: корабль с уроном 100 потоплен; бой кончается, когда у одной стороны нет кораблей или кончились раунды', () => {
  const sunk = battle([ship('sloop')], [ship('galleon')]);
  assert.deepEqual([sunk.rounds, sunk.a, sunk.b], [8, [100], [15]]); // шлюп потоплен на 8-м раунде, дальше бой не идёт
  const over = battle(fleet('galleon', 1), [ship('carrack')]);
  assert.deepEqual([over.rounds, over.b], [7, [100]]); // три тихих раунда и четыре залпа: потоплена каракка, галеон цел почти полностью
  const full = battle([ship('indiaman')], [ship('indiaman')]);
  assert.deepEqual([full.rounds, full.a.every((d) => d < 100)], [11, true]); // раунды кончились раньше кораблей
  assert.deepEqual(battle([], fleet('carrack', 2)), { rounds: 0, a: [], b: [0, 0] }); // сражаться некому
  assert.ok([...sunk.a, ...sunk.b, ...full.a, ...full.b].every((d) => d >= 0 && d <= 100));
});

test('раздел 5, пример: два шлюпа в дозоре нашли галеон — у второго шлюпа урон 37, у галеона 62; три шлюпа галеон топят', () => {
  const duel = battle(fleet('sloop', 2), fleet('galleon', 1));
  assert.deepEqual([duel.a, duel.b], [[100, 37], [62]]);
  assert.equal(duel.rounds, 11);
  // Шлюпы потеряли (25 + 25 × 0,37) / 50 = 68% корпусов, галеон 62%.
  assert.deepEqual(battle(fleet('sloop', 3), fleet('galleon', 1)).b, [100]);
});

test('раздел 12: бой один на один и флотов, как в таблице свода', () => {
  const outcome = (a: Combatant[], b: Combatant[]): [number[], number[]] => ((o) => [[...o.a], [...o.b]] as [number[], number[]])(battle(a, b));
  assert.deepEqual(outcome([ship('sloop')], [ship('carrack')]), [[28], [97]]); // шлюп бьёт каракк
  assert.deepEqual(outcome([ship('sloop')], [ship('fluyte')]), [[62], [54]]); // флейтов — иногда
  assert.deepEqual(outcome([ship('sloop')], [ship('galleon')]), [[100], [15]]); // с галеоном шлюпу не справиться
  const frigates = outcome(fleet('frigate', 4), fleet('galleon', 3)); // несколько фрегатов разбивают галеоны
  assert.deepEqual(frigates, [[100, 31, 0, 0], [100, 100, 100]]);
  assert.deepEqual(outcome([ship('shipOfTheLine')], [ship('galleon')]), [[1], [100]]);
  assert.deepEqual(outcome([ship('shipOfTheLine')], [ship('frigate')]), [[7], [100]]);
  assert.deepEqual(outcome([ship('shipOfTheLine')], [ship('raider')]), [[33], [100]]);
  assert.deepEqual(outcome([ship('ironclad')], [ship('shipOfTheLine')]), [[18], [100]]); // броненосец — сильнейший корабль
});
