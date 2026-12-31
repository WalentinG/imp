// Встречи, уклонение, исход боя и медали: правила Щ10, Щ22–Щ26, Щ33 свода «Флот». Часть 8б, пункт 4.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seaZones } from '../src/board/index.ts';
import { MEDALS } from '../src/content/index.ts';
import type { Battle, Evaded, Lost, Medal } from '../src/modules/navy/api.ts';
import { might, wantsBattle } from '../src/modules/navy/fleets.ts';
import { escapeChance } from '../src/modules/navy/meet.ts';
import { capitalOf } from '../src/modules/politics/api.ts';
import { turnOrder } from '../src/modules/trade/api.ts';
import { E, F, mission, sail, shipOf, squads, type Squad } from './fleets.ts';
import { chance, pol, stocked } from './helpers.ts';
import { SIX } from './six.ts';
import { said, step, warring } from './lands.ts';
import { sea } from './sea.ts';

const H = 'holland';
/** Ходят E и F, у всех полно еды: корабли не голодают, и урон после хода — только от боя. */
const world = (...wars: [string, string][]) => warring(stocked(sea(), Object.fromEntries(SIX.map((p) => [p, { grain: 200 }]))), ...wars);
const war = (...list: Squad[]) => squads(world([E, F]), ...list);
const battles = (events: Parameters<typeof said>[0]): Battle[] => said(events, 'navy/battle');
const galleons = (owner: string, n: number, extra: Partial<Squad> = {}): Squad => ({ owner, kind: 'galleon', n, at: 2, ...extra });
const cell = (game: ReturnType<typeof world>, power: string): number => capitalOf(pol(game), power);

test('Щ23: дозор ищет всех врагов в зоне; стоянка и мир боя не дают', () => {
  const patrol = step(war(galleons(E, 2, { mission: 'patrol' }), { owner: F, kind: 'fluyte', at: 2 }), []);
  assert.deepEqual(battles(patrol.events).map((b) => [b.zone, b.seeker, b.found, b.winner]), [[2, E, F, E]]);
  assert.deepEqual(said(patrol.events, 'navy/lost'), [{ power: F, ship: 'france-fluyte-1', reason: 'бой' } satisfies Lost]);
  assert.deepEqual(battles(step(war(galleons(E, 2), { owner: F, kind: 'fluyte', at: 2 })).events), []); // стоянка никого не ищет
  const peace = squads(world(), galleons(E, 2, { mission: 'patrol' }), { owner: F, kind: 'fluyte', at: 2 });
  assert.deepEqual(battles(step(peace).events), []); // войны нет
  const other = war(galleons(E, 2, { mission: 'patrol' }), { owner: H, kind: 'fluyte', at: 2 });
  assert.deepEqual(battles(step(other).events), []); // с Голландией войны нет
});

test('Щ22: домашний флот боя не принимает, пока не вышел', () => {
  const game = war(galleons(E, 2, { mission: 'patrol' }), { owner: F, kind: 'fluyte' });
  assert.deepEqual(battles(step(game).events), []);
  // Вышел в эту же зону в этот ход — тогда встреча есть.
  const out = step(game, [sail(game, ['france-fluyte-1'], 2, F)]);
  assert.equal(battles(out.events).length, 1);
});

test('Щ23: блокада ищет только тех, кто в этот ход вышел из порта столицы или вошёл в него', () => {
  const port = { kind: 'blockade', port: cell(world(), F) };
  const blockade = (...rest: Squad[]) => war(galleons(E, 2, { mission: port }), ...rest);
  assert.deepEqual(battles(step(blockade({ owner: F, kind: 'fluyte', at: 2 })).events), []); // стоит в зоне: не её дело
  const leaving = blockade({ owner: F, kind: 'fluyte' });
  assert.deepEqual(battles(step(leaving, [sail(leaving, ['france-fluyte-1'], 2, F)]).events).map((b) => [b.zone, b.found]), [[2, F]]);
  const further = blockade({ owner: F, kind: 'fluyte' });
  assert.deepEqual(battles(step(further, [sail(further, ['france-fluyte-1'], 3, F)]).events), []); // ушёл дальше зоны порта
  const entering = blockade({ owner: F, kind: 'fluyte', at: 3 });
  const entered = step(entering, [sail(entering, ['france-fluyte-1'], 'home', F)]);
  assert.deepEqual(battles(entered.events).map((b) => [b.zone, b.found]), [[2, F]]); // встречена в зоне порта, до входа
  assert.equal(shipOf(entered.game, 'france-fluyte-1'), undefined); // потоплена
  assert.deepEqual(battles(step(blockade({ owner: F, kind: 'fluyte' })).events), []); // дома
});

test('Щ23: флот с высадкой ищут все враги в зоне, и стоящие тоже, при любой смелости', () => {
  const landing = { kind: 'landing', to: 2 };
  const game = war({ owner: E, kind: 'fluyte', n: 2, at: 2, mission: landing }, galleons(F, 1, { courage: 'careful' }));
  const seen = battles(step(game).events);
  assert.deepEqual(seen.map((b) => [b.seeker, b.found]), [[F, E]]);
  // Если высадки нет, стоящий и осторожный галеон никого не ищет.
  const none = war({ owner: E, kind: 'fluyte', n: 2, at: 2 }, galleons(F, 1, { courage: 'careful' }));
  assert.deepEqual(battles(step(none).events), []);
});

test('Щ24: мощь — сумма огня × сумма корпус × целость / уязвимость; хочет боя обычный при равной мощи, смелый при половине, осторожный при двойной', () => {
  const [one, two] = [[{ kind: 'galleon', damage: 0 }], [{ kind: 'galleon', damage: 0 }, { kind: 'galleon', damage: 0 }]] as const;
  assert.equal(might(two), 4 * might(one)); // огонь вдвое, корпус вдвое
  assert.ok(might([{ kind: 'galleon', damage: 50 }]) < might(one) && might([{ kind: 'galleon', damage: 50 }]) > 0);
  assert.ok(might([{ kind: 'ironclad', damage: 0 }]) > might([{ kind: 'shipOfTheLine', damage: 0 }]));
  const table = (mine: number, theirs: number): boolean[] => (['careful', 'normal', 'bold'] as const).map((c) => wantsBattle(c, mine, theirs));
  assert.deepEqual(table(10, 10), [false, true, true]);
  assert.deepEqual(table(5, 10), [false, false, true]);
  assert.deepEqual(table(4, 10), [false, false, false]);
  assert.deepEqual(table(20, 10), [true, true, true]);
  // В игре: равный флот, осторожный дозор боя не ищет, обычный — ищет.
  const rival = { owner: F, kind: 'galleon', n: 2, at: 2 } as const;
  assert.deepEqual(battles(step(war(galleons(E, 2, { mission: 'patrol', courage: 'careful' }), rival)).events), []);
  assert.equal(battles(step(war(galleons(E, 2, { mission: 'patrol' }), rival)).events).length, 1);
});

test('Щ25: кто боя не хочет и быстрее, пробует уйти: вышло — остаётся в зоне с уроном от залпа вдогонку, нет — бой', () => {
  const game = war(galleons(E, 1, { mission: 'patrol' }), { owner: F, kind: 'sloop', at: 2 });
  const tries = Array.from({ length: 40 }, (_, seed) => step(chance(game, seed)));
  const fled = tries.filter(({ events }) => said(events, 'navy/evaded').length);
  // Шлюп быстрее галеона на 2 и слабее почти вчетверо: 50 + 20 − 20.
  assert.ok(fled.length > 10 && fled.length < 30, `ушли ${fled.length} из 40`);
  for (const { events } of tries) assert.equal(said(events, 'navy/evaded').length + battles(events).length, 1);
  for (const { game: after, events } of fled) {
    const [{ ships, hits }] = said(events, 'navy/evaded') as [Evaded];
    assert.deepEqual([ships, hits!.length], [['france-sloop-1'], 1]);
    assert.ok(hits![0]!.after > 0);
    const sloop = shipOf(after, 'france-sloop-1')!;
    assert.deepEqual([sloop.at, sloop.damage], [2, hits![0]!.after]); // остался в зоне, в этот ход не чинится
  }
  // Не быстрее — не уйти: галеон против галеона слабее, но с той же скоростью.
  const slow = war(galleons(E, 3, { mission: 'patrol' }), galleons(F, 1));
  assert.deepEqual([said(step(slow).events, 'navy/evaded').length, battles(step(slow).events).length], [0, 1]);
  // Смелый не уходит никогда.
  const bold = war(galleons(E, 1, { mission: 'patrol' }), { owner: F, kind: 'frigate', at: 2, courage: 'bold' });
  for (let seed = 0; seed < 10; seed++) assert.equal(battles(step(chance(bold, seed)).events).length, 1);
  // Искавший боя не хочет — ничего не происходит, и уклоняться не от чего.
  const timid = war(galleons(E, 1, { mission: 'patrol', courage: 'careful' }), { owner: F, kind: 'frigate', at: 2 });
  assert.deepEqual([said(step(timid).events, 'navy/evaded').length, battles(step(timid).events).length], [0, 0]);
});

test('Щ25: шанс уйти растёт с ходом и падает с перевесом врага, от 10 до 80%', () => {
  assert.deepEqual([escapeChance(1, 1, 1), escapeChance(2, 1, 1), escapeChance(1, 3, 1), escapeChance(1, 100, 1), escapeChance(5, 1, 1)], [60, 70, 40, 10, 80]);
});

test('Щ26: зоны идут по порядку номеров; быстрый флот ищет первым, потом очередь Б3; пара встречается раз в ход', () => {
  const both = (fast: string) => war({ owner: E, kind: fast === E ? 'frigate' : 'galleon', n: 2, at: 2, mission: 'patrol', courage: 'bold' }, { owner: F, kind: fast === F ? 'frigate' : 'galleon', n: 2, at: 2, mission: 'patrol', courage: 'bold' });
  for (const fast of [E, F]) assert.deepEqual(battles(step(both(fast)).events).map((b) => b.seeker), [fast]); // ищут оба, встреча одна: первым искал быстрый
  const queue = turnOrder([E, F], 1);
  const level = war({ owner: E, kind: 'galleon', n: 2, at: 2, mission: 'patrol' }, { owner: F, kind: 'galleon', n: 2, at: 2, mission: 'patrol' });
  assert.deepEqual(battles(step(level).events).map((b) => b.seeker), [queue[0]]); // скорость равна — по очереди Б3
  // Зоны по порядку: бой в зоне 2 раньше боя в зоне 3, хотя корабли в зоне 3 записаны первыми.
  const wide = squads(world([E, F], [E, H]), { owner: E, kind: 'galleon', n: 2, at: 3, mission: 'patrol' }, { owner: H, kind: 'fluyte', at: 3 }, { owner: E, kind: 'galleon', n: 2, at: 2, mission: 'patrol' }, { owner: F, kind: 'fluyte', at: 2 });
  assert.deepEqual(battles(step(wide).events).map((b) => [b.zone, b.found]), [[2, F], [3, H]]);
});

test('Щ26: урон прежних боёв хода остаётся; два флота встречаются раз в ход; союзных боёв нет', () => {
  const game = squads(world([E, F], [E, H]), { owner: E, kind: 'galleon', n: 2, at: 2, mission: 'patrol' }, { owner: F, kind: 'galleon', at: 2 }, { owner: H, kind: 'galleon', at: 2 });
  const [first, second] = battles(step(game).events);
  assert.ok(first && second, 'два боя за ход: с каждым врагом отдельно');
  assert.deepEqual([first.seeker, second.seeker], [E, E]);
  const ours = (b: Battle) => b.ships.filter((s) => s.owner === E).map((s) => [s.before, s.after]);
  assert.deepEqual(ours(second).map(([before]) => before), ours(first).map(([, after]) => after)); // второй бой начался с уроном первого
  assert.deepEqual(battles(step(game).events).map((b) => b.found), turnOrder([F, H], 1).map((p) => p));
});

test('Щ33: проиграл тот, кто потерял большую долю корпусов; уцелевшие отходят в соседнюю зону на стоянку, победитель остаётся', () => {
  // Два шлюпа против галеона: силы близки, исход решают броски (Щ31).
  const winners = new Set<string>();
  for (let seed = 0; seed < 20; seed++) {
    const { game, events } = step(chance(war({ owner: E, kind: 'sloop', n: 2, at: 2, mission: 'patrol' }, galleons(F, 1)), seed));
    const [b] = battles(events);
    const [one, two, big] = b!.ships.map((s) => s.after) as [number, number, number];
    assert.equal(b!.winner, one + two >= 2 * big ? F : E);
    winners.add(b!.winner);
    for (const s of b!.ships) {
      const now = shipOf(game, s.id);
      if (s.after >= 100) assert.equal(now, undefined);
      else {
        assert.deepEqual([now!.damage, now!.points], [s.after, s.owner === b!.winner ? MEDALS.won : MEDALS.lost]);
        if (s.owner === b!.winner) assert.equal(now!.at, 2);
        else assert.deepEqual([seaZones(game.board).near[1]!.includes(now!.at!), now!.mission!.kind], [true, 'anchor']);
      }
    }
  }
  assert.equal(winners.size, 2);
  // Три шлюпа топят галеон.
  const three = step(war({ owner: E, kind: 'sloop', n: 3, at: 2, mission: 'patrol' }, galleons(F, 1)));
  assert.equal(battles(three.events)[0]!.winner, E);
  assert.equal(shipOf(three.game, 'france-galleon-1'), undefined);
  assert.deepEqual(shipOf(three.game, 'england-sloop-2')?.at, 2); // победитель остаётся
});

test('Щ33: побитый отходит туда, где нет врага, второй раз за ход не бьётся; шёл домой — в порт не вошёл', () => {
  const near = seaZones(world().board).near[1]!;
  assert.ok(near.length > 1, 'у зоны боя несколько соседей');
  const beaten = (at: number) => galleons(F, 4, { at });
  const hunters = (at: number) => galleons(E, 5, { mission: 'patrol', at });
  /** Где стоят уцелевшие французы: все вместе и после единственного боя. */
  const refugeOf = ({ game, events }: ReturnType<typeof step>): number | undefined => {
    assert.deepEqual(battles(events).map((b) => [b.zone, b.winner]), [[2, E]]);
    const places = [...new Set([1, 2, 3, 4].map((i) => shipOf(game, `france-galleon-${i}`)).filter((s) => s !== undefined).map((s) => s.at))];
    assert.equal(places.length, 1, 'кто-то уцелел');
    return places[0];
  };
  for (const guarded of near) {
    const at = refugeOf(step(war(hunters(2), hunters(guarded), beaten(2))))!;
    assert.ok(near.includes(at) && at !== guarded);
  }
  // Враг во всех соседних зонах: отходит всё равно, но в этот ход там не бьётся.
  assert.ok(near.includes(refugeOf(step(war(hunters(2), ...near.map(hunters), beaten(2))))!));
  const inbound = war(hunters(2), beaten(3));
  assert.ok(near.includes(refugeOf(step(inbound, [sail(inbound, [1, 2, 3, 4].map((i) => `france-galleon-${i}`), 'home', F)]))!));
});

test('Щ10: за бой корабль получает очки, 5 победитель и 3 проигравший; каждые 15 очков — медаль', () => {
  const game = war(galleons(E, 3, { mission: 'patrol', points: 10 }), { owner: F, kind: 'galleon', at: 2, points: 12 });
  const fight = step(game);
  assert.equal(battles(fight.events)[0]!.winner, E);
  assert.deepEqual(['england-galleon-1', 'england-galleon-3'].map((id) => shipOf(fight.game, id)?.points), [10 + MEDALS.won, 10 + MEDALS.won]);
  assert.deepEqual(said(fight.events, 'navy/medal').map((m: Medal) => [m.power, m.ship, m.medals]), [[E, 'england-galleon-1', 1], [E, 'england-galleon-2', 1], [E, 'england-galleon-3', 1]]);
  // Проигравший с уцелевшим кораблём получает меньше; потопленный уже не получает.
  const lost = step(war({ owner: E, kind: 'sloop', n: 2, at: 2, mission: 'patrol', points: 12 }, galleons(F, 1)));
  assert.equal(shipOf(lost.game, 'england-sloop-2')?.points, 12 + MEDALS.lost);
  assert.deepEqual(said(lost.events, 'navy/medal').map((m: Medal) => m.ship), ['england-sloop-2']);
});

test('Щ8: корабль, который был в бою, в этот ход не чинится; остальные чинят 10', () => {
  const game = war(galleons(E, 3, { mission: 'patrol', damage: 30 }), { owner: F, kind: 'fluyte', at: 2, damage: 0 }, { owner: E, kind: 'carrack', at: 5, damage: 30 });
  const after = step(game);
  const [b] = battles(after.events);
  const fought = b!.ships.find((s) => s.id === 'england-galleon-1')!;
  assert.equal(shipOf(after.game, 'england-galleon-1')!.damage, fought.after); // без починки
  assert.equal(shipOf(after.game, 'england-carrack-1')!.damage, 20); // не воевал, поел и починился
  assert.equal(mission(['x'], 'patrol').order, 'mission');
});
