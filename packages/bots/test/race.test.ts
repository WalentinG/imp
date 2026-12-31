// Гонка к победе: свод «Соперники», Ъ123–Ъ131, Ъ139. Карта border: у держав по три области с фортом 1; у нас 4–6 (столица 6), у врага 7–9 (столица 9); для победы нужно 10.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { MAPS } from '../tournament/maps.ts';
import { PLAIN, bot } from '../src/index.ts';
import { council } from '../src/bot/council.ts';
import { armyOf } from '../src/bot/force.ts';
import { chasing, joining, quarry, sparedMinors } from '../src/bot/hunt.ts';
import { minorsOf, neighboursOf, pol, powersOf, provincesOf } from '../src/bot/parts.ts';
import { dashing, etaOf, hunting, lacking, paceOf } from '../src/bot/race.ts';
import { afloat } from '../src/bot/shoal.ts';
import { host, patch, troops, withArmy, withStock } from './state.ts';

const [US, FOE] = ['france', 'holland'] as const;
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const border = withStock(at(MAPS.border(1), 30), US, { money: 5000 });
const owned = (game: Game, land: Record<number, string>): Game => patch(game, 'politics', { owners: { ...pol(game).owners, ...land } });
const free = Object.entries(pol(border).owners);
const others = free.filter(([, o]) => o !== US && o !== FOE).map(([p]) => Number(p));
/** У нас ещё `n` областей сверх своих трёх. */
const grown = (n: number): Game => owned(border, Object.fromEntries(others.slice(0, n).map((p) => [p, US])));

test('Ъ123: гонка — областей не хватает и за сколько ходов их доберут: темп по прибавке с начала партии или по войску', () => {
  const game = withArmy(at(grown(3), 60), troops(US, 6, 1), troops(FOE, 9, 9));
  assert.equal(lacking(game, US), lacking(border, US) - 3);
  assert.equal(paceOf(game, US), 3 / 60);
  assert.equal(etaOf(game, US), lacking(game, US) / (3 / 60));
  assert.equal(etaOf(game, FOE), lacking(game, FOE) / (9 / 30));
  assert.equal(etaOf(withArmy(border), US), Infinity);
});

const near = MAPS.neighbours(1);
const minor = (game: Game, power: string): string | undefined => minorsOf(game).find((m) => provincesOf(game, m).some((p) => neighboursOf(game.board, p).some((n) => pol(game).owners[n] === power)));
const WE = powersOf(near).find((p) => minor(near, p))!;
const PREY = minor(near, WE)!;
const edge = provincesOf(near, WE).find((p) => neighboursOf(near.board, p).some((n) => pol(near).owners[n] === PREY))!;
const ready = (turn: number): Game => withStock(at(withArmy(near, host(WE, edge, 14), troops(PREY, provincesOf(near, PREY)[0]!, 1)), turn), WE, { money: 5000, grain: 400 });
const none = () => false;

test('Ъ124: с 45-го хода малые страны берут подряд, не дожидаясь срока характера', () => {
  assert.deepEqual([hunting(ready(20)), hunting(ready(45))], [false, true]);
  assert.equal(quarry(ready(20), WE, armyOf(ready(20), WE), [], none), undefined);
  assert.ok(quarry(ready(45), WE, armyOf(ready(45), WE), [], none));
  const late = { ...PLAIN, since: 200 };
  const wars = (turn: number): Order[] => bot(ready(turn), WE, late).filter((o) => o.order === 'war');
  assert.deepEqual([wars(20).length, wars(45).length], [0, 1]);
  assert.ok(hunting(owned(border, Object.fromEntries(others.slice(0, 2).map((p) => [p, US])))), 'половина нужного у кого-то — раньше срока');
});

test('Ъ125: дружба не мешает брать страну, кроме той, что вот-вот присоединится сама', () => {
  const friend = (relation: number, turn = 45): Game => patch(ready(turn), 'diplomacy', { missions: { [WE]: { [PREY]: 'embassy' } }, relations: { [WE]: { [PREY]: relation } } });
  assert.deepEqual([joining(friend(30), WE, PREY), joining(friend(70), WE, PREY)], [false, true]);
  assert.deepEqual([sparedMinors(friend(30), WE), sparedMinors(friend(70), WE), sparedMinors(friend(30, 20), WE)], [[], [PREY], [PREY]]);
});

test('Ъ126: рывок — когда не хватает не больше трети нужного, по расчёту это не дольше двенадцати ходов и никто не придёт раньше', () => {
  const need = lacking(border, US);
  const close = grown(need - 2);
  assert.equal(lacking(close, US), 2);
  assert.ok(dashing(withArmy(close, troops(US, 6, 6)), US));
  // Войско не сильнейшее — рвутся всё равно: успевают.
  assert.ok(dashing(withArmy(close, troops(US, 6, 6), troops(FOE, 9, 9)), US));
  assert.ok(!dashing(withArmy(border, troops(US, 6, 6)), US));
});

test('Ъ127: войну с малой страной не кончают миром, пока отдохнувшее войско её берёт', () => {
  const war = (turn: number, losses: number): Game => patch(withArmy(ready(turn), host(WE, edge, 14).map((r) => ({ ...r, losses })), troops(PREY, provincesOf(near, PREY)[0]!, 1)), 'diplomacy', { wars: [[WE, PREY]] });
  assert.ok(chasing(war(60, 45), WE, PREY));
  assert.ok(!bot(war(60, 45), WE, PLAIN).some((o) => o.order === 'peace' && o.to === PREY));
  const weak = patch(withArmy(ready(60), troops(WE, edge, 2)), 'diplomacy', { wars: [[WE, PREY]] });
  assert.ok(!chasing(weak, WE, PREY));
});

test('Ъ128: без денег на удар купцы в десант не уходят', () => {
  const isle = at(MAPS.islands(1), 30);
  const ships = [1, 2].map((n) => ({ id: `${US}-carrack-${n}`, owner: US, kind: 'carrack', damage: 0, points: 0 }));
  const war = patch(patch(withArmy(isle, troops(US, 6, 6, 'culverin'), troops('england', 2, 1, 'musketeers')), 'navy', { ships }), 'diplomacy', { wars: [[US, 'england']] });
  const out = (money: number): Order[] => bot(withStock(war, US, { money }), US).filter((o) => (o.order === 'sail' && o.to !== 'home') || o.order === 'mission');
  assert.ok(out(5000).length > 0);
  assert.deepEqual(out(20), []);
});

test('Ъ129: отряд на малую страну-врага уходит раньше гарнизонов', () => {
  const foe = powersOf(near).find((p) => p !== WE)!;
  const game = patch(ready(60), 'diplomacy', { wars: [[WE, PREY], [WE, foe]] });
  const { attacks } = council(game, WE, [foe], [foe, PREY], armyOf(game, WE), none, 5000);
  assert.ok(attacks[0] && pol(game).owners[attacks[0].to as number] === PREY);
});

test('Ъ130: с казной в $3000 и в рывке науке платят', () => {
  const close = withArmy(grown(lacking(border, US) - 2), troops(US, 6, 8));
  const pay = (money: number): number => Object.values((bot(withStock(close, US, { money }), US).find((o) => o.order === 'research')?.plan ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);
  assert.ok(dashing(close, US));
  assert.deepEqual([pay(2500) > 0, pay(9000) > 0], [false, true]);
});

test('Ъ131: на мели груз уступает торгам трюмы, и лишнее идёт на продажу', () => {
  const docked = (game: Game): Game => withStock(patch(game, 'navy', { ships: [{ id: `${US}-carrack-1`, owner: US, kind: 'carrack', damage: 0, points: 0 }] }), US, { copper: 40, bronze: 3 });
  const land = docked(border);
  const orders: Order[] = [{ power: US, order: 'trade', bids: {}, offers: {} }];
  assert.deepEqual(afloat(land, US, 5000, orders), orders);
  const sold = afloat(land, US, 20, orders).find((o) => o.order === 'trade')!.offers as Record<string, number>;
  assert.ok(sold.copper! > 0 && !('bronze' in sold), 'своё оставляют');
  const isle = docked(MAPS.islands(1));
  assert.deepEqual(afloat(isle, US, 150, orders), orders, 'острову груз дороже');
  assert.notDeepEqual(afloat(isle, US, 0, orders), orders, 'но не без гроша');
});

test('Ъ139: до победы не больше трёх областей — бьют всем, что есть, и не держат взятое', () => {
  // Область 8 взята у врага, у его столицы 9 стоит войско: оно достаёт до 8; область 7 пуста.
  const scene = (land: number): Game => {
    const more = others.filter((p) => ![8, 12].includes(p)).slice(0, land);
    return patch(withArmy(owned(border, { 8: US, ...Object.fromEntries(more.map((p) => [p, US])) }), host(US, 8, 8), troops(FOE, 9, 8, 'musketeers')), 'diplomacy', { wars: [[US, FOE]] });
  };
  const hits = (game: Game): unknown[] => council(game, US, [FOE], [FOE], armyOf(game, US), none, 5000).attacks.map((o) => o.to);
  assert.deepEqual([lacking(scene(1), US), lacking(scene(3), US)], [5, 3]);
  assert.deepEqual([hits(scene(1)).includes(7), hits(scene(3)).includes(7)], [false, true]);
});
