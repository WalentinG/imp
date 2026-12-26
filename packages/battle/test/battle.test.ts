// Правила боя на поле; номера — из README пакета.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRESETS, act, attackKind, autoplay, blow, canFire, cellAt, charges, distance, green, makeBattle, neighbors, reachOf, think, zone, type Battle, type Plan, type Recruit, type Unit } from '../src/core/index.ts';

const plan = (a: string[], d: string[], extra: Partial<Plan> = {}): Plan => ({ land: 'plain', fort: 0, guns: 'royal', seed: 5, armies: [a.map((kind): Recruit => ({ kind })), d.map((kind): Recruit => ({ kind }))], ...extra });
const put = (b: Battle, u: Unit, c: number, r: number): void => { u.at = cellAt(b.w, c, r); };
const open = (b: Battle): Battle => { b.ground.fill('open'); return b; };

test('Т1: поле 16 × 15, атакующий слева, защитник справа, никто не стоит на чужой клетке', () => {
  const b = makeBattle(plan(PRESETS.era2!.map((r) => r.kind), PRESETS.era2!.map((r) => r.kind)));
  assert.equal(b.w * b.h, 240);
  for (const u of b.units) assert.ok(zone(b, u.side).includes(u.at));
  assert.equal(new Set(b.units.map((u) => u.at)).size, b.units.length);
});

test('Т2: соседей у клетки внутри поля шесть, расстояние по ряду — разность колонок', () => {
  assert.equal(neighbors(16, 15, cellAt(16, 5, 5)).length, 6);
  assert.equal(distance(16, cellAt(16, 2, 4), cellAt(16, 9, 4)), 7);
  for (const n of neighbors(16, 15, cellAt(16, 5, 6))) assert.equal(distance(16, cellAt(16, 5, 6), n), 1);
});

test('Т3: полк идёт на «ход» клеток, лес и холм стоят две', () => {
  const b = open(makeBattle(plan(['pikemen'], ['pikemen'])));
  const u = b.units[0]!;
  put(b, u, 2, 7);
  assert.equal(Math.max(...[...reachOf(b, u).cost.keys()].map((c) => distance(b.w, u.at, c))), 3);
  for (const n of neighbors(b.w, b.h, u.at)) b.ground[n] = 'woods';
  assert.equal(Math.max(...[...reachOf(b, u).cost.keys()].map((c) => distance(b.w, u.at, c))), 2);
});

test('Т4: после удара полк свой ход закончил', () => {
  const b = open(makeBattle(plan(['musketeers'], ['pikemen'])));
  put(b, b.units[0]!, 5, 7); put(b, b.units[1]!, 8, 7);
  assert.equal(act(b, { type: 'attack', unit: 0, target: 1 })[0]!.type, 'fire');
  assert.equal(b.units[0]!.done, true);
  assert.deepEqual(act(b, { type: 'move', unit: 0, to: cellAt(b.w, 4, 7) }), []);
});

test('Т5: тяжёлая артиллерия в ход, когда её катили, не стреляет; лёгкая стреляет', () => {
  const b = open(makeBattle(plan(['royalArtillery', 'horseArtillery'], ['pikemen'])));
  put(b, b.units[0]!, 3, 7); put(b, b.units[1]!, 3, 9); put(b, b.units[2]!, 9, 7);
  act(b, { type: 'move', unit: 0, to: cellAt(b.w, 4, 7) });
  act(b, { type: 'move', unit: 1, to: cellAt(b.w, 4, 9) });
  assert.equal(canFire(b, b.units[0]!, b.units[2]!), false);
  assert.equal(canFire(b, b.units[1]!, b.units[2]!), true);
});

test('Т6: потери — красное, столько же серого; с четырьмя медалями серого нет', () => {
  const b = open(makeBattle({ ...plan(['musketeers', 'musketeers'], ['pikemen', 'pikemen']), armies: [[{ kind: 'musketeers' }, { kind: 'musketeers' }], [{ kind: 'pikemen' }, { kind: 'pikemen', medals: 4 }]] }));
  put(b, b.units[0]!, 5, 5); put(b, b.units[1]!, 5, 9); put(b, b.units[2]!, 8, 5); put(b, b.units[3]!, 8, 9);
  act(b, { type: 'attack', unit: 0, target: 2 });
  act(b, { type: 'attack', unit: 1, target: 3 });
  assert.ok(b.units[2]!.red > 0 && b.units[2]!.gray === b.units[2]!.red);
  assert.ok(b.units[3]!.red > 0 && b.units[3]!.gray === 0);
});

test('Т7: удар слабеет вместе с полком', () => {
  const b = open(makeBattle(plan(['musketeers'], ['pikemen'])));
  const full = blow(b, b.units[0]!, b.units[1]!, 'fire');
  b.units[0]!.red = 25; b.units[0]!.gray = 25;
  assert.equal(blow(b, b.units[0]!, b.units[1]!, 'fire'), full / 2);
});

test('Т8: в рукопашной враг отвечает, на выстрел — нет', () => {
  const b = open(makeBattle(plan(['pikemen', 'musketeers'], ['pikemen'])));
  put(b, b.units[0]!, 7, 7); put(b, b.units[1]!, 5, 7); put(b, b.units[2]!, 8, 7);
  const melee = act(b, { type: 'attack', unit: 0, target: 2 })[0]!;
  assert.ok(melee.type === 'melee' && melee.back > 0);
  assert.equal(b.units[1]!.red, 0);
});

test('Т9: кто не стрелял, стреляет в чужой ход по вошедшему в дальность — один раз', () => {
  const b = open(makeBattle(plan(['pikemen', 'pikemen'], ['musketeers'])));
  put(b, b.units[0]!, 2, 7); put(b, b.units[1]!, 2, 9); put(b, b.units[2]!, 9, 7);
  const first = act(b, { type: 'move', unit: 0, to: cellAt(b.w, 5, 7) });
  assert.ok(first.some((h) => h.type === 'fire' && h.chance));
  assert.equal(b.units[2]!.reserved, 0);
  assert.ok(!act(b, { type: 'move', unit: 1, to: cellAt(b.w, 5, 9) }).some((h) => h.type === 'fire'));
});

test('Т10: без зелёного полк разбит и бежит к своему краю; красное 100 — погиб', () => {
  const b = open(makeBattle(plan(['pikemen', 'musketeers'], ['musketeers'])));
  put(b, b.units[0]!, 6, 7); put(b, b.units[1]!, 1, 1); put(b, b.units[2]!, 9, 7);
  b.units[0]!.red = 45; b.units[0]!.gray = 45; b.units[0]!.done = true; b.units[1]!.done = true;
  act(b, { type: 'endTurn' });
  act(b, { type: 'attack', unit: 2, target: 0 });
  assert.equal(b.units[0]!.fate, 'broken');
  const flight = act(b, { type: 'endTurn' });
  assert.ok(flight.some((h) => h.type === 'flee'));
  assert.ok(b.units[0]!.at % b.w < 6);
});

test('Т11: окружённый разбитый полк сдаётся', () => {
  const b = open(makeBattle(plan(['pikemen', 'musketeers'], ['pikemen', 'pikemen', 'pikemen', 'pikemen', 'pikemen', 'pikemen'])));
  put(b, b.units[0]!, 6, 7); put(b, b.units[1]!, 1, 1);
  neighbors(b.w, b.h, b.units[0]!.at).forEach((n, i) => { b.units[2 + i]!.at = n; });
  Object.assign(b.units[0]!, { red: 50, gray: 50, fate: 'broken' });
  b.side = 1;
  act(b, { type: 'endTurn' });
  assert.equal(b.units[0]!.fate, 'captured');
});

test('Т12: генерал возвращает дух соседям, сам не бьётся', () => {
  const b = open(makeBattle(plan(['general', 'pikemen'], ['pikemen'])));
  put(b, b.units[0]!, 3, 7); put(b, b.units[1]!, 4, 7); put(b, b.units[2]!, 12, 7);
  b.units[1]!.red = 20; b.units[1]!.gray = 20;
  const was = green(b.units[1]!);
  act(b, { type: 'rally', unit: 0 });
  assert.ok(green(b.units[1]!) > was && b.units[1]!.red === 20);
  assert.equal(attackKind(b, b.units[0]!, b.units[2]!), null);
});

test('Т13: клинки не достают ни стены, ни пушки; ружья через стену — только по стоящим у неё', () => {
  const b = makeBattle(plan(['pikemen', 'musketeers'], ['musketeers', 'musketeers'], { fort: 1 }));
  const gun = b.units.find((u) => u.gun)!;
  put(b, b.units[0]!, b.wall - 1, gun.at / b.w | 0); put(b, b.units[1]!, b.wall - 2, 3);
  put(b, b.units[2]!, b.wall + 1, 3); put(b, b.units[3]!, b.wall + 3, 3);
  assert.equal(attackKind(b, b.units[0]!, gun), null);
  assert.equal(canFire(b, b.units[1]!, b.units[2]!), true);
  assert.equal(canFire(b, b.units[1]!, b.units[3]!), false);
});

test('Т14: пушка разбита — в стене пролом, через него можно пройти', () => {
  const b = makeBattle(plan(['royalArtillery'], ['pikemen'], { fort: 1 }));
  const gun = b.units.find((u) => u.gun)!;
  gun.red = 49; gun.gray = 49;
  b.units[0]!.at = gun.at - 6;
  const out = act(b, { type: 'attack', unit: 0, target: gun.id });
  assert.ok(out.some((h) => h.type === 'breach'));
  assert.equal(b.ground[gun.at], 'breach');
});

test('Т15: артиллерия пробивает стену за несколько попаданий', () => {
  const b = makeBattle(plan(['royalArtillery'], ['pikemen'], { fort: 2 }));
  const cell = cellAt(b.w, b.wall, 0);
  b.units[0]!.at = cellAt(b.w, b.wall - 5, 0);
  let shots = 0;
  while (b.ground[cell] === 'wall' && shots < 20) { act(b, { type: 'shell', unit: 0, cell }); act(b, { type: 'endTurn' }); act(b, { type: 'endTurn' }); shots++; }
  assert.ok(shots >= 4 && shots <= 7, `попаданий ${shots}`);
});

test('Т16: срок вышел — область за защитником; отступление отдаёт бой, полки целы', () => {
  const b = makeBattle(plan(['pikemen'], ['pikemen']));
  for (let i = 0; i < 36 && !b.over; i++) act(b, { type: 'endTurn' });
  assert.deepEqual(b.over, { winner: 1, why: 'time' });
  const c = makeBattle(plan(['pikemen'], ['pikemen']));
  act(c, { type: 'retreat' });
  assert.deepEqual(c.over, { winner: 1, why: 'retreat' });
  assert.equal(c.units[0]!.fate, 'away');
});

test('Т17: конница с разгона бьёт сильнее, но не по пикам и не в лес', () => {
  const b = open(makeBattle(plan(['lancers'], ['musketeers', 'pikemen'])));
  const [u, soft, pikes] = b.units as [Unit, Unit, Unit];
  assert.equal(charges(b, u, soft, 2), true);
  assert.equal(charges(b, u, soft, 1), false);
  assert.equal(charges(b, u, pikes, 3), false);
  b.ground[soft.at] = 'woods';
  assert.equal(charges(b, u, soft, 3), false);
});

test('Т18: бой с тем же номером идёт так же', () => {
  const play = (): string => { const b = makeBattle(plan(PRESETS.era1!.map((r) => r.kind), PRESETS.tribe!.map((r) => r.kind))); autoplay(b, (a) => act(b, a)); return JSON.stringify([b.over, b.turn, b.units.map((u) => [u.red, u.fate])]); };
  assert.equal(play(), play());
});

test('Т19: компьютер доводит бой до конца и не даёт негодных приказов', () => {
  for (const [a, d, fort] of [['era2', 'era2', 0], ['era3', 'era2', 2], ['era1', 'horde', 0], ['cav2', 'era1', 1]] as const) {
    const b = makeBattle({ land: 'woods', fort, guns: 'royal', seed: 3, armies: [PRESETS[a]!, PRESETS[d]!] });
    let steps = 0;
    while (!b.over && steps++ < 3000) {
      const action = think(b);
      const out = act(b, action);
      assert.ok(out.length > 0 || action.type === 'done', `пустой приказ ${JSON.stringify(action)}`);
    }
    assert.ok(b.over, `${a} против ${d}: бой не кончился`);
  }
});

test('Т20: сильнейший в поле побеждает: эпоха III берёт поле у эпохи II, эпоха I — нет', () => {
  const wins = (a: string, d: string): number => {
    let n = 0;
    for (let seed = 1; seed <= 6; seed++) { const b = makeBattle({ land: 'plain', fort: 0, guns: 'royal', seed, armies: [PRESETS[a]!, PRESETS[d]!] }); autoplay(b, (x) => act(b, x)); n += b.over!.winner === 0 ? 1 : 0; }
    return n;
  };
  assert.ok(wins('era3', 'era2') >= 5);
  assert.ok(wins('era1', 'era2') <= 1);
});
