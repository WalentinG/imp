// Атаки хода: правила Ш11, Ч1–Ч6, Ч19–Ч21 и Ю5 свода «Армия и бой», по одному тесту на правило. Карта — front.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { borders, buildBoard } from '../src/board/index.ts';
import { validate, type Game } from '../src/index.ts';
import { attackCost } from '../src/modules/army/api.ts';
import { PORTUGAL, arm, at, civ, onTurn, patch, pol, shelf, stocked, studying } from './helpers.ts';
import { foe, said, step } from './lands.ts';
import { front, go, hit } from './front.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const [P, S, F] = ['portugal-knights-1', 'spain-knights-1', 'france-knights-1'] as const;
/** Где стоит полк и какие у него потери; undefined — погиб. */
const where = (game: Game, id: string): [number, number] | undefined => {
  const r = arm(game).find((x) => x.id === id);
  return r && [r.province, r.losses];
};

test('Ш11: переходы раньше боёв: пришедший защищает новую область, а старую не защищает', () => {
  const start = front([['portugal', 'knights', 1], ['spain', 'levies', 3]]);
  const came = step(start, [go(2, P), hit(2, 'spain-levies-1')]);
  assert.deepEqual(said(came.events, 'army/battle').map((b) => [b.won, b.losses.length]), [[false, 2]]);
  const left = step(front([['portugal', 'knights', 2], ['spain', 'levies', 3]]), [go(1, P), hit(2, 'spain-levies-1')]);
  assert.deepEqual(said(left.events, 'army/battle').map((b) => [b.won, b.losses.length]), [[true, 1]]);
  assert.deepEqual(where(left.game, P), [1, 0]);
});

test('Ч1: атаковать можно область по соседству: врага или ничью', () => {
  const start = front([['portugal', 'knights', 2], ['portugal', 'knights', 1], ['portugal', 'levies', 2, 50], ['spain', 'knights', 4]], { wars: [['portugal', 'spain']] });
  assert.equal(validate(start, hit(3, P)).ok, true);
  assert.equal(validate(start, hit(8, S)).ok, true); // ничья
  assert.deepEqual(validate(start, hit(6, P)), refuse('войны с france нет'));
  assert.deepEqual(validate(start, hit(1, P)), refuse('область своя'));
  assert.deepEqual(validate(start, hit(8, P)), refuse('область не граничит'));
  assert.deepEqual(validate(start, hit(3, P, 'portugal-knights-2')), refuse('область не граничит')); // второй — из области 1
  assert.deepEqual(validate(start, hit(3, 'portugal-levies-1')), refuse('полк разбит'));
  assert.deepEqual(validate(start, hit(3, P, P)), refuse('полк повторяется'));
  assert.deepEqual(validate(start, hit(3, 'portugal-knights-9')), refuse('нет такого полка'));
  assert.deepEqual(validate(start, { ...hit(3, P), regiments: [] }), refuse('нужен regiments: список имён полков'));
  for (const to of [0, 9, '3', undefined]) assert.deepEqual(validate(start, { ...hit(3, P), to }), refuse('нет такой области'));
  assert.equal(validate(front([['portugal', 'knights', 1]]), hit(5, P)).ok, true); // и столицу
  // Приказ у полка один: из перехода и атаки действует первый.
  const { events } = step(start, [go(1, P), hit(3, P)]);
  assert.deepEqual(said(events, 'army/orderDropped'), [{ order: hit(3, P), reason: 'полку уже отдан приказ' }]);
  assert.deepEqual(said(events, 'army/battle'), []);
});

test('Ч2: области граничат, если у них есть соседние клетки суши; река не мешает', () => {
  const board = buildBoard(PORTUGAL);
  assert.deepEqual([borders(board, 1, 2), borders(board, 2, 1), borders(board, 2, 3), borders(board, 2, 4), borders(board, 1, 1)], [true, true, true, false, false]);
  const strip = (row: string, provinces: string, rivers: [number, number][][] = []) => buildBoard({ version: 1, layout: 'staggered', w: 5, h: 1, seed: 1, cells: [row], provinces: [provinces], rivers });
  assert.equal(borders(strip('ggggg', '11122', [[[2, 0], [3, 0]]]), 1, 2), true);
  assert.equal(borders(strip('gg~gg', '11022'), 1, 2), false);
  assert.equal(borders(strip('gg~gg', '11122'), 1, 2), false); // море в области — не суша
});

test('Ч3: все полки державы, идущие в одну область, — одна армия', () => {
  const start = front([['france', 'knights', 6], ['france', 'levies', 7], ['portugal', 'pikemen', 2]]);
  const { game, events } = step(start, [hit(2, F), hit(2, 'france-levies-1')]);
  assert.deepEqual(said(events, 'army/battle').map((b) => b.losses.map((l: { regiment: string }) => l.regiment)), [['france-levies-1', F, 'portugal-pikemen-1']]);
  assert.deepEqual(arm(game).map((r) => r.province), [2, 2, 1]); // защитник бежал в свою область 1 (Ч19)
});

test('Ч4: ушедший в атаку свою область не защищает, остальные защищают без приказа', () => {
  const start = front([['portugal', 'knights', 2], ['portugal', 'levies', 2], ['spain', 'squires', 3]]);
  // Оруженосцы быстрее: бьют ополчение, пока рыцари в пути.
  const { events } = step(start, [hit(6, P), hit(2, 'spain-squires-1')]);
  const [first] = said(events, 'army/battle');
  assert.deepEqual([first.attacker, first.losses.map((l: { regiment: string }) => l.regiment)], ['spain', ['spain-squires-1', 'portugal-levies-1']]);
});

test('Ч5: бои идут от большей инициативы к меньшей — среднему «ходу» полков; при равной — по очереди держав', () => {
  const order = (game: Game, ...orders: Parameters<typeof step>[1] & object): string[] => said(step(game, orders).events, 'army/battle').map((b) => b.attacker);
  // Пикинёры 3, рыцари 4, оруженосцы 6.
  const start = front([['portugal', 'pikemen', 2], ['spain', 'squires', 4], ['france', 'knights', 6]]);
  assert.deepEqual(order(start, hit(3, 'portugal-pikemen-1'), hit(8, 'spain-squires-1'), hit(2, F)), ['spain', 'france', 'portugal']);
  // Оруженосцы с двумя аркебузирами: (6 + 2 + 2) / 3 — вниз до 3, медленнее рыцарей.
  const mixed = front([['spain', 'squires', 4], ['spain', 'arquebusiers', 4], ['spain', 'arquebusiers', 4], ['france', 'knights', 6]]);
  assert.deepEqual(order(mixed, hit(8, 'spain-squires-1', 'spain-arquebusiers-1', 'spain-arquebusiers-2'), hit(2, F)), ['france', 'spain']);
  // Равные: второй ход — с Испании, третий — с Португалии назад.
  const even = front([['spain', 'knights', 4], ['france', 'knights', 6]]);
  const both = [hit(2, F), hit(8, S)];
  assert.deepEqual([order(onTurn(even, 2), ...both), order(onTurn(even, 3), ...both)], [['spain', 'france'], ['france', 'spain']]);
});

test('Ч6: область перешла к тому, с кем войны нет, — атаки нет; к врагу — бой с ним, уже потрёпанным', () => {
  const posts: Parameters<typeof front>[0] = [['portugal', 'pikemen', 2], ['portugal', 'pikemen', 2], ['france', 'knights', 7], ['spain', 'levies', 3], ['spain', 'levies', 3]];
  const orders = [hit(3, 'portugal-pikemen-1', 'portugal-pikemen-2'), hit(3, F)];
  const peace = step(front(posts, { wars: [['portugal', 'spain'], ['france', 'spain']] }), orders);
  assert.deepEqual(said(peace.events, 'army/battle').map((b) => b.attacker), ['france']);
  assert.deepEqual(said(peace.events, 'army/orderDropped'), [{ order: orders[0], reason: 'область сменила владельца' }]);
  assert.deepEqual(where(peace.game, 'portugal-pikemen-1'), [2, 0]);
  const war = said(step(front(posts), orders).events, 'army/battle');
  assert.deepEqual(war.map((b) => [b.attacker, b.defender]), [['france', 'spain'], ['portugal', 'france']]);
  const wounds = war[0].losses[0].to;
  assert.ok(wounds > 0);
  assert.equal(war[1].losses.find((l: { regiment: string }) => l.regiment === F).from, wounds);
});

test('Ч19: после победы в область входит вся армия, с разбитыми; защитник бежит в соседнюю свою область, а некуда — гибнет', () => {
  const start = front([['portugal', 'pikemen', 2, 40], ['portugal', 'pikemen', 2], ['portugal', 'pikemen', 2], ['portugal', 'pikemen', 2], ['spain', 'pikemen', 3], ['spain', 'pikemen', 3], ['spain', 'pikemen', 3], ['spain', 'levies', 3, 60]]);
  const attack = hit(3, 'portugal-pikemen-1', 'portugal-pikemen-2', 'portugal-pikemen-3', 'portugal-pikemen-4');
  const { game, events } = step(start, [attack]);
  assert.deepEqual(arm(game).filter((r) => r.owner === 'portugal').map((r) => r.province), [3, 3, 3, 3]);
  assert.equal(where(game, 'portugal-pikemen-1')![1], 50); // разбит, но вошёл со всеми
  assert.deepEqual(arm(game).filter((r) => r.owner === 'spain').map((r) => r.province), [4, 4, 4, 4]);
  assert.deepEqual(said(events, 'army/died'), []);
  assert.deepEqual(said(events, 'army/marched'), [{ power: 'spain', regiments: ['spain-pikemen-1', 'spain-pikemen-2', 'spain-pikemen-3', 'spain-levies-1'], from: 3, to: 4 }]);
  assert.deepEqual(said(events, 'army/captured'), [{ power: 'portugal', from: 'spain', province: 3 }]);
  assert.deepEqual(Object.keys(said(events, 'army/battle')[0].luck), ['attacker', 'defender']); // Ч17
  // Область 4 уже не испанская: бежать некуда.
  const alone = patch(start, 'politics', { ...pol(start), owners: { ...pol(start).owners, 4: 'france' } });
  const cornered = step(alone, [attack]);
  assert.deepEqual(said(cornered.events, 'army/died').map((d) => [d.regiment, d.reason]), ['spain-pikemen-1', 'spain-pikemen-2', 'spain-pikemen-3', 'spain-levies-1'].map((id) => [id, 'бой']));
});

test('Ч20: после неудачи все возвращаются, и разбитые; дом взят — в соседнюю свою область', () => {
  // Кулеврина сбивает пушку, но за стеной пикинёры: они и пушка разбивают лучников и ополчение.
  const posts: Parameters<typeof front>[0] = [...Array.from({ length: 7 }, (): ['portugal', 'bowmen', number] => ['portugal', 'bowmen', 2]), ['portugal', 'levies', 2], ['portugal', 'culverin', 2], ['france', 'levies', 6]];
  const orders = [hit(3, ...Array.from({ length: 7 }, (_, i) => `portugal-bowmen-${i + 1}`), 'portugal-levies-1', 'portugal-culverin-1')];
  const guards = Array.from({ length: 5 }, (): ['spain', 'pikemen', number] => ['spain', 'pikemen', 3]);
  const lost = step(front([...posts, ...guards], { fort: 1 }), orders);
  assert.deepEqual(said(lost.events, 'army/died'), []);
  assert.equal(where(lost.game, 'portugal-levies-1')![0], 2);
  const [home, wounds] = where(lost.game, 'portugal-bowmen-1')!;
  assert.ok(home === 2 && wounds >= 50);
  // Тем временем их область взяли, хотя и позже их боя: уходят в соседнюю свою область 1.
  const homeless = step(front([...posts, ...guards], { fort: 1 }), [...orders, hit(2, 'france-levies-1')]);
  assert.deepEqual([said(homeless.events, 'army/died'), where(homeless.game, 'portugal-levies-1')?.[0], where(homeless.game, 'portugal-bowmen-1')?.[0]], [[], 1, 1]);
  // Уйти некуда — погибают «некуда вернуться»: тот же отход, что в Ч19, там и проверено.
  // А победителю дом не нужен.
  const won = step(front(posts), [...orders, hit(2, 'france-levies-1')]);
  assert.deepEqual([where(won.game, 'portugal-levies-1'), where(won.game, 'france-levies-1')], [[3, 0], [2, 0]]);
});

test('Ч21: в бою разбиты все пушки — форт теряет уровень, кто бы ни победил', () => {
  const fort = (game: Game): number | undefined => civ(game).forts[at(game, 4, 0)];
  const archers: Parameters<typeof front>[0] = [...Array.from({ length: 7 }, (): ['portugal', 'bowmen', number] => ['portugal', 'bowmen', 2]), ['portugal', 'culverin', 2]];
  const attack = hit(3, ...Array.from({ length: 7 }, (_, i) => `portugal-bowmen-${i + 1}`), 'portugal-culverin-1');
  const won = step(front(archers, { fort: 1 }), [attack]);
  assert.deepEqual([fort(won.game), said(won.events, 'army/battle')[0].fort], [undefined, { from: 1, to: 0 }]);
  assert.deepEqual(said(won.events, 'civilians/fortBroken'), [{ province: 3, cell: at(won.game, 4, 0), level: 0 }]);
  // Пушка разбита, но пикинёры за стеной устояли.
  const held = step(front([...archers, ...Array.from({ length: 5 }, (): ['spain', 'pikemen', number] => ['spain', 'pikemen', 3])], { fort: 1 }), [attack]);
  assert.deepEqual([said(held.events, 'army/battle')[0].won, fort(held.game)], [false, undefined]);
  // Две пушки из трёх целы — уровень прежний.
  assert.equal(fort(step(front(archers, { fort: 3 }), [attack]).game), 3);
});

test('Ю5: мир в этот же ход отменяет атаки между сторонами, полки остаются на месте', () => {
  const start = front([['portugal', 'knights', 2], ['spain', 'levies', 3]]);
  const { game, events } = step(start, [hit(3, P), foe('spain', 'peace'), foe('portugal', 'peace', 'spain')]);
  assert.deepEqual(said(events, 'army/orderDropped'), [{ order: hit(3, P), reason: 'мир' }]);
  assert.deepEqual([said(events, 'army/battle'), where(game, P)], [[], [2, 0]]);
  // Одного предложения мало.
  assert.equal(said(step(start, [hit(3, P), foe('spain', 'peace')]).events, 'army/battle').length, 1);
});

test('Ш9: полк, который в этот ход был в бою, не восстанавливается', () => {
  const start = front([['portugal', 'knights', 2, 20], ['portugal', 'pikemen', 2, 20], ['spain', 'levies', 3, 49]]);
  const { game } = step(start, [hit(3, P)]);
  assert.deepEqual([where(game, P), where(game, 'portugal-pikemen-1')], [[3, 20], [2, 10]]);
});

test('Ч3: бой помнит, откуда пришла армия: все области её полков до боя, по возрастанию', () => {
  const one = said(step(front([['portugal', 'knights', 2], ['spain', 'levies', 3]]), [hit(3, P)]).events, 'army/battle')[0];
  assert.deepEqual([one.province, one.from], [3, [2]]);
  const two = said(step(front([['france', 'knights', 7], ['france', 'knights', 6]]), [hit(2, F, 'france-knights-2')]).events, 'army/battle')[0];
  assert.deepEqual([two.province, two.from, two.won], [2, [6, 7], true]);
});

test('Ч29: полк в атаке стоит $50, $75, $100 или $125 по его эпохе, с военным финансированием вдвое дешевле; оборона и переход бесплатны', () => {
  const start = front([['portugal', 'knights', 2], ['portugal', 'halberdiers', 2], ['portugal', 'levies', 1], ['spain', 'levies', 3]]);
  const spent = (game: Game, ...orders: Parameters<typeof step>[1] & object[]): number[] => {
    const { game: after } = step(game, orders);
    return ['portugal', 'spain'].map((p) => shelf(game, p).money - shelf(after, p).money);
  };
  assert.deepEqual((['pikemen', 'halberdiers', 'regulars', 'rifleInfantry'] as const).map((kind) => attackCost(start.state.modules.technology as never, 'portugal', [{ kind }])), [50, 75, 100, 125]);
  const both = hit(3, P, 'portugal-halberdiers-1');
  assert.deepEqual(spent(start, both), [50 + 75, 0]);
  assert.deepEqual(spent(studying(start, { known: ['modernMilitaryFunding'] }), both), [62, 0]);
  assert.deepEqual(spent(start, go(2, 'portugal-levies-1')), [0, 0]);
});

test('Ч29: нет денег — атаки нет, полки остаются и обороняются; кредит в счёт', () => {
  const start = (money: number, limit = 0): Game => stocked(front([['portugal', 'knights', 2], ['portugal', 'knights', 2], ['spain', 'levies', 3]]), { portugal: { money, limit } });
  assert.deepEqual(validate(start(49), hit(3, P)), refuse('не хватает денег на атаку'));
  assert.equal(validate(start(0, 50), hit(3, P)).ok, true);
  // Порознь каждая по карману, вместе — нет: вторая отпала.
  const second = hit(6, 'portugal-knights-2');
  const { game, events } = step(start(50), [hit(3, P), second]);
  assert.deepEqual(said(events, 'army/orderDropped'), [{ order: second, reason: 'не хватило денег на атаку' }]);
  assert.deepEqual([where(game, P)?.[0], where(game, 'portugal-knights-2'), shelf(game, 'portugal').money], [3, [2, 0], 0]);
});

test('Ч47: предел — на всю армию, хоть из разных областей; запас входит во взятую область без очков, запас защитника отступает', () => {
  // Столицу не бросают без боя (Ч22). По 10 очков у каждого: победа даёт медаль.
  const crew = (owner: string, kind: 'guards' | 'levies', province: number, n: number, points = 0) => Array.from({ length: n }, (): Parameters<typeof front>[0][number] => [owner, kind, province, 0, points]);
  const ids = (from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `france-guards-${from + i}`);
  const start = front([...crew('france', 'guards', 5, 7, 10), ...crew('france', 'guards', 6, 6, 10), ...crew('portugal', 'levies', 1, 12)]);
  const fought = (game: Game) => {
    const { game: after, events } = step(game, [hit(1, ...ids(1, 7)), hit(1, ...ids(8, 13))]);
    const [battle] = said(events, 'army/battle');
    return { after, battle, medals: said(events, 'army/medal').length };
  };
  const { after, battle, medals } = fought(start);
  assert.deepEqual([battle.won, battle.from, battle.losses.length, medals], [true, [5, 6], 25, 10]);
  assert.deepEqual(battle.reserve, [...ids(11, 13), 'portugal-levies-11', 'portugal-levies-12']);
  assert.ok(ids(1, 13).every((id) => where(after, id)?.[0] === 1));
  assert.deepEqual(where(after, 'portugal-levies-12'), [2, 0]);
  // «Национализм» — двенадцать.
  assert.deepEqual(fought(studying(start, { known: ['nationalism'] }, 'france')).battle.reserve, ['france-guards-13', 'portugal-levies-11', 'portugal-levies-12']);
});
