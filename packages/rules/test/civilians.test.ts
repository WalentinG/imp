// Клетки и гражданские отряды: правила К1–К8, Г1–Г32 и О1–О5 сводов, по одному тесту на правило.
// К7 (рыба) проверяется в transport.test.ts: её собирает порт.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEPOSITS } from '../src/content/index.ts';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { knownDeposits, levelOf, yieldOf } from '../src/modules/civilians/api.ts';
import { BUILDER, ENGINEER, EXPLORER, PORTUGAL, at, civ, cmd, duo, ind, patch, pol, shelf, solo, turn, unit } from './helpers.ts';

const reason = (game: Game, order: ReturnType<typeof cmd>): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
const hire = (kind: string, power = 'portugal'): Order => ({ power, order: 'hire', kind });
/** Материалов вдоволь, пашня открыта до уровня 4, пастбище — до 2. */
const RICH = { stock: { start: { lumber: 40, castIron: 40 } }, technology: { known: ['landEnclosure', 'seedDrill', 'moldboardPlow', 'cropRotation'] } };
/** Номер партии, в которой на клетке (2,5) руда есть (true) или её нет (false). */
const seedWhere = (lies: boolean): number => {
  for (let seed = 1; seed < 200; seed++) if (at(solo(), 2, 5) in civ(solo({}, seed)).deposits === lies) return seed;
  throw new Error('нет подходящего номера партии');
};

test('К1: вид клетки и её ресурс задаёт сетка, в игре они не меняются', () => {
  let game = turn(solo(), [cmd('move', BUILDER, 5, 3)]);
  game = turn(turn(game, [cmd('improve', BUILDER)]));
  assert.deepEqual(game.board.cells.filter((c) => c.y === 3).map((c) => c.code).join(''), PORTUGAL.cells[3]);
  assert.equal(yieldOf(game.board, civ(game), at(game, 5, 3))!.good, 'grain');
  assert.equal(yieldOf(game.board, civ(game), at(game, 3, 4))!.good, 'meat');
  assert.equal(yieldOf(game.board, civ(game), at(game, 4, 5))!.good, 'wool');
});

test('К2: выработка клетки за ход равна её уровню', () => {
  let game = solo(RICH);
  const pasture = at(game, 3, 4);
  assert.deepEqual(yieldOf(game.board, civ(game), pasture), { good: 'meat', amount: 1 });
  game = turn(turn(game, [cmd('improve', BUILDER)]));
  assert.deepEqual(yieldOf(game.board, civ(game), pasture), { good: 'meat', amount: 2 });
});

test('К3: уровень 0 ничего не даёт; кустарник начинает с 0 и растёт только до 1', () => {
  let game = solo();
  const scrub = at(game, 2, 4);
  assert.equal(yieldOf(game.board, civ(game), scrub), null);
  game = turn(turn(turn(game, [cmd('move', BUILDER, 2, 4)]), [cmd('improve', BUILDER)]));
  assert.deepEqual(yieldOf(game.board, civ(game), scrub), { good: 'timber', amount: 1 });
  assert.equal(reason(game, cmd('improve', BUILDER)), 'предел уровня');
});

test('К4: равнина ничего не даёт и не улучшается', () => {
  const game = turn(solo(), [cmd('move', BUILDER, 6, 2)]);
  assert.equal(yieldOf(game.board, civ(game), at(game, 6, 2)), null);
  assert.equal(reason(game, cmd('improve', BUILDER)), 'клетка без ресурса');
});

test('К5: руда только там, где месторождение; до находки старателя клетку улучшать нельзя', () => {
  /** Старатель разведывает холм (2,5) и уходит, строитель приходит на его место. */
  const survey = (game: Game): Game => {
    game = turn(turn(game, [cmd('move', EXPLORER, 2, 5)]), [cmd('prospect', EXPLORER)]);
    return turn(turn(game, [cmd('move', EXPLORER, 1, 5)]), [cmd('move', BUILDER, 2, 5)]);
  };
  const unknown = turn(solo(), [cmd('move', BUILDER, 2, 5)]);
  assert.equal(reason(unknown, cmd('improve', BUILDER)), 'руда не разведана');

  let rich = survey(solo({}, seedWhere(true)));
  assert.equal(reason(rich, cmd('improve', BUILDER)), null);
  rich = turn(turn(rich, [cmd('improve', BUILDER)]));
  const ore = civ(rich).deposits[at(rich, 2, 5)];
  assert.deepEqual(yieldOf(rich.board, civ(rich), at(rich, 2, 5)), { good: ore, amount: 1 });

  const poor = survey(solo({}, seedWhere(false)));
  assert.equal(reason(poor, cmd('improve', BUILDER)), 'месторождения нет');
  assert.equal(yieldOf(poor.board, civ(poor), at(poor, 2, 5)), null);
});

test('К6: на клетке руды одно месторождение одного вида; где и какое — от номера партии', () => {
  const a = civ(solo({}, 7)).deposits;
  assert.deepEqual(civ(solo({}, 7)).deposits, a);
  assert.notDeepEqual(civ(solo({}, 8)).deposits, a);
  const game = solo({}, 7);
  for (const [cell, ore] of Object.entries(a)) {
    const table = DEPOSITS[game.board.cells[Number(cell)]!.code];
    assert.ok(table?.kinds.some(([kind]) => kind === ore), `клетка ${cell}: ${ore}`);
  }
  const all = new Set(Array.from({ length: 30 }, (_, seed) => Object.values(civ(solo({}, seed)).deposits)).flat());
  assert.deepEqual([...all].sort(), ['coal', 'copper', 'iron', 'tin']);
});

test('К8: клетки вокруг столицы в начале партии имеют уровень 1, кроме неразведанной руды', () => {
  const game = solo();
  const level = (x: number, y: number) => levelOf(civ(game), at(game, x, y));
  assert.deepEqual([level(3, 4), level(5, 4), level(4, 3), level(3, 5), level(4, 5)], [1, 1, 1, 1, 1]);
  assert.equal(level(3, 3), 0); // болото
  assert.equal(Object.keys(civ(game).levels).length, 5);
});

test('Г1: в начале у державы строитель, инженер и старатель', () => {
  const game = duo();
  for (const power of ['portugal', 'spain'])
    assert.deepEqual(civ(game).units.filter((u) => u.power === power).map((u) => u.kind).sort(), ['builder', 'engineer', 'explorer']);
  assert.equal(unit(game, ENGINEER)!.cell, at(game, 4, 4));
});

test('Г2: свои отряды стоят на одной клетке вместе, а работает на ней один; дорога с клетки стройке не мешает', () => {
  const game = solo();
  assert.equal(new Set(civ(game).units.map((u) => u.cell)).size, 3);
  assert.equal(reason(game, cmd('move', BUILDER, 4, 4)), null);
  const result = resolveTurn(game, [cmd('move', BUILDER, 4, 3), cmd('move', EXPLORER, 4, 3)]);
  assert.equal(unit(result.game, BUILDER)!.cell, at(game, 4, 3));
  assert.equal(unit(result.game, EXPLORER)!.cell, at(game, 4, 3));
  assert.equal(result.events.some((e) => e.type === 'civilians/orderDropped'), false);
  // Строитель поднимает пашню два хода; инженер приходит к нему и ведёт дорогу дальше, не дожидаясь.
  const met = turn(game, [cmd('improve', BUILDER, 5, 3), cmd('move', ENGINEER, 5, 3)]);
  assert.deepEqual([unit(met, BUILDER)!.cell, unit(met, ENGINEER)!.cell], [at(game, 5, 3), at(game, 5, 3)]);
  assert.equal(civ(met).works.length, 1);
  assert.equal(reason(met, cmd('port', ENGINEER)), 'здесь уже строят');
  const led = turn(met, [cmd('road', ENGINEER, 4, 3)]);
  assert.deepEqual([civ(led).roads.length, unit(led, ENGINEER)!.cell], [1, at(game, 4, 3)]);
  assert.equal(levelOf(civ(led), at(game, 5, 3)), levelOf(civ(game), at(game, 5, 3)) + 1);
});

test('Г3: отряд не ест; новый покупается за деньги и бумагу и появляется на следующий ход', () => {
  const bought = turn(solo(), [hire('builder')]);
  assert.equal(unit(bought, 'portugal-builder-2')!.kind, 'builder');
  // Через три хода партия с лишним отрядом отличается складом только на его цену.
  const [a, b] = [bought, turn(solo())].map((game) => shelf(turn(turn(turn(game)))));
  assert.deepEqual(a, { ...b, money: b!.money - 500, paper: b!.paper - 3 });
});

test('Г4: отряд ходит только по своей земле; переход на любую свою клетку занимает ход', () => {
  const game = duo();
  assert.equal(reason(game, cmd('move', BUILDER, 5, 3)), 'чужая клетка');
  assert.equal(reason(game, cmd('move', BUILDER, 0, 0)), 'море');
  assert.equal(reason(game, cmd('move', BUILDER, 9, 3)), 'нет такой клетки');
  const far = turn(game, [cmd('move', BUILDER, 5, 0)]); // через всю страну за один ход
  assert.equal(unit(far, BUILDER)!.cell, at(game, 5, 0));
  assert.equal(shelf(far).lumber, 10);
});

test('Г5: область захватил враг — гражданские отряды в ней погибают; захватил тот, с кем мир, — возвращаются в столицу', () => {
  let game = turn(duo(), [cmd('move', BUILDER, 5, 0)]);
  game = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 2: 'spain' } });
  assert.equal(unit(resolveTurn(game, []).game, BUILDER)!.cell, pol(game).capitals.portugal);
  const result = resolveTurn(patch(game, 'diplomacy', { ...(game.state.modules.diplomacy as object), wars: [['portugal', 'spain']] }), []);
  assert.equal(unit(result.game, BUILDER), undefined);
  assert.equal(civ(result.game).units.filter((u) => u.power === 'portugal').length, 2);
  assert.ok(result.events.some((e) => e.type === 'civilians/died'));
});

test('Г6: отряд можно распустить без возврата затрат, пропустить его ход, усыпить и разбудить', () => {
  let game = turn(solo(RICH), [cmd('improve', BUILDER), cmd('sleep', EXPLORER)]);
  assert.equal(unit(game, EXPLORER)!.asleep, true);
  assert.equal(civ(game).works.length, 1);
  const idle = turn(game);
  assert.deepEqual(unit(idle, ENGINEER), unit(game, ENGINEER));
  game = turn(game, [cmd('disband', BUILDER), cmd('move', EXPLORER, 5, 3)]);
  assert.equal(unit(game, BUILDER), undefined);
  assert.equal(civ(game).works.length, 0);
  assert.equal(shelf(game).lumber, 36);
  assert.equal(unit(game, EXPLORER)!.asleep, false);
  // Разбудить: отряд снова ждёт приказа, никуда не идёт; не спящего будить нельзя.
  game = turn(game, [cmd('sleep', EXPLORER)]);
  const cell = unit(game, EXPLORER)!.cell;
  game = turn(game, [cmd('wake', EXPLORER)]);
  assert.deepEqual([unit(game, EXPLORER)!.asleep, unit(game, EXPLORER)!.cell], [false, cell]);
  assert.equal(reason(game, cmd('wake', EXPLORER)), 'отряд не спит');
});

test('Г10: строитель поднимает уровень клетки, на которой стоит, на 1', () => {
  let game = turn(solo(), [cmd('move', BUILDER, 5, 3)]);
  game = turn(turn(game, [cmd('improve', BUILDER)]));
  assert.equal(levelOf(civ(game), at(game, 5, 3)), 1);
  assert.equal(reason(game, cmd('improve', ENGINEER)), 'это делает строитель');
});

/** Поднимает пашню (5,3) с 0 до 4; для каждого уровня — сколько списано и сколько ходов заняло. */
function climb(): { spent: number[]; turns: number[] } {
  let game = turn(solo(RICH), [cmd('move', BUILDER, 5, 3)]);
  const farm = at(game, 5, 3);
  const spent: number[] = [];
  const turns: number[] = [];
  for (let level = 1; level <= 4; level++) {
    const before = shelf(game);
    game = turn(game, [cmd('improve', BUILDER)]);
    assert.equal(before.lumber - shelf(game).lumber, before.castIron - shelf(game).castIron);
    spent.push(before.lumber - shelf(game).lumber);
    let n = 1;
    for (; levelOf(civ(game), farm) < level; n++) {
      assert.equal(validate(game, cmd('improve', BUILDER)).ok, false); // занят
      game = turn(game);
    }
    turns.push(n);
  }
  return { spent, turns };
}

test('Г11: цена уровней 1–4 — 1, 4, 8 и 16 досок и чугуна, списывается при отдаче приказа', () => {
  assert.deepEqual(climb().spent, [1, 4, 8, 16]);
});

test('Г12: уровни 2–4 открывает наука, по каждому ресурсу отдельно', () => {
  // Строитель стоит на пастбище уровня 1.
  const knowing = (...known: string[]) => reason(solo({ technology: { known } }), cmd('improve', BUILDER));
  assert.equal(knowing(), 'нужна наука');
  assert.equal(knowing('landEnclosure'), 'нужна наука'); // она про зерно
  assert.equal(knowing('cropRotation'), null);
});

test('Г13: срок работы — 2, 2, 3 и 4 хода для уровней 1–4', () => {
  assert.deepEqual(climb().turns, [2, 2, 3, 4]);
});

test('Г14: нельзя улучшать чужую клетку, клетку на пределе, неразведанную руду, клетку без ресурса и без материалов', () => {
  let game = turn(solo(), [cmd('move', BUILDER, 5, 3)]);
  const lost = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 3: 'spain' } });
  assert.equal(reason(lost, cmd('improve', BUILDER)), 'нет посольства');
  const full = solo(RICH);
  assert.equal(reason(patch(full, 'civilians', { ...civ(full), levels: { [at(full, 3, 4)]: 4 } }), cmd('improve', BUILDER)), 'предел уровня');
  assert.equal(reason(turn(solo(), [cmd('move', BUILDER, 3, 3)]), cmd('improve', BUILDER)), 'руда не разведана');
  assert.equal(reason(turn(solo(), [cmd('move', BUILDER, 6, 2)]), cmd('improve', BUILDER)), 'клетка без ресурса');
  assert.equal(reason(solo({ ...RICH, stock: { start: { lumber: 3, castIron: 9 } } }), cmd('improve', BUILDER)), 'не хватает материалов');
  // Два приказа проходят проверку порознь, а на оба материалов нет: второму отказывает склад.
  game = turn(solo({ stock: { start: { lumber: 1, castIron: 1 } } }), [cmd('move', BUILDER, 5, 3)]);
  const result = resolveTurn(game, [cmd('road', ENGINEER, 4, 3), cmd('improve', BUILDER)]);
  assert.equal(civ(result.game).roads.length, 1);
  assert.equal(levelOf(civ(result.game), at(game, 5, 3)), 0);
  assert.equal(shelf(result.game).lumber, 0);
  assert.equal((result.events.find((e) => e.type === 'civilians/orderDropped')!.data as { reason: string }).reason, 'не хватило материалов');
});

test('Г15: улучшение и разведка на другой клетке начинаются в тот же ход; отказ — по этой клетке, а не по месту отряда', () => {
  const game = solo();
  const [grain, hill] = [at(game, 5, 3), at(game, 2, 5)];
  const after = turn(game, [cmd('improve', BUILDER, 5, 3), cmd('prospect', EXPLORER, 2, 5)]);
  assert.equal(civ(after).works.find((w) => w.cell === grain)!.turnsLeft, 1);
  assert.equal(levelOf(civ(turn(after)), grain), levelOf(civ(game), grain) + 1);
  assert.notEqual(civ(after).surveys.portugal![hill], undefined);
  assert.deepEqual([unit(after, BUILDER)!.cell, unit(after, EXPLORER)!.cell], [grain, hill]);

  assert.equal(reason(game, cmd('improve', BUILDER, 6, 2)), 'клетка без ресурса');
  assert.equal(reason(game, cmd('improve', BUILDER, 2, 5)), 'руда не разведана');
  assert.equal(reason(game, cmd('prospect', EXPLORER, 5, 3)), 'не клетка руды');
  assert.equal(reason(game, cmd('improve', BUILDER, 99, 99)), 'нет такой клетки');
  const engineer = game.board.cells[unit(game, ENGINEER)!.cell]!;
  assert.notEqual(reason(game, cmd('improve', BUILDER, engineer.x, engineer.y)), 'клетка занята');
});

test('Г15: двое своих на одну клетку — работает первый, второй получает отказ; без x, y работа идёт на месте', () => {
  const game = solo();
  const second = { ...unit(game, BUILDER)!, id: 'portugal-builder-2' };
  const pair = patch(game, 'civilians', { ...civ(game), units: [...civ(game).units, second] });
  const both = resolveTurn(pair, [cmd('improve', second.id, 5, 3), cmd('improve', BUILDER, 5, 3)]);
  const dropped = both.events.filter((e) => e.type === 'civilians/orderDropped').map((e) => (e.data as { reason: string }).reason);
  assert.deepEqual(dropped, ['здесь уже работает другой отряд']);
  assert.equal(unit(both.game, BUILDER)!.cell, unit(game, BUILDER)!.cell);
  const there = turn(game, [cmd('move', BUILDER, 5, 3)]);
  assert.deepEqual(civ(turn(there, [cmd('improve', BUILDER, 5, 3)])), civ(turn(there, [cmd('improve', BUILDER)])));
});

test('Г20: инженер строит дорогу из своей клетки в соседнюю за 1 доску и 1 чугун; срок 1 ход, через холмы и болото 2, через горы 3', () => {
  const game = turn(solo(), [cmd('road', ENGINEER, 4, 3)]);
  assert.deepEqual(civ(game).roads, [[at(game, 4, 3), at(game, 4, 4)]]);
  assert.deepEqual([shelf(game).lumber, shelf(game).castIron], [9, 9]);
  assert.equal(civ(game).works.length, 0);
  assert.equal(reason(game, cmd('road', ENGINEER, 4, 4)), 'дорога уже есть'); // инженер уже на (4,3), Г20а
  assert.equal(reason(game, cmd('road', ENGINEER, 4, 1)), 'не соседняя клетка');
  assert.equal(reason(game, cmd('road', BUILDER, 4, 3)), 'это делает инженер');
  // Откуда, куда и за сколько ходов: срок по более трудной из двух клеток, в обе стороны одинаково.
  const cases = [[5, 3, 4, 3, 1], [4, 4, 4, 5, 2], [4, 5, 4, 4, 2], [3, 3, 4, 3, 2], [5, 3, 6, 4, 3], [6, 4, 5, 3, 3], [4, 5, 5, 5, 3]] as const;
  for (const [x, y, u, v, turns] of cases) {
    let hard = x === 4 && y === 4 ? solo() : turn(solo(), [cmd('move', ENGINEER, x, y)]);
    hard = turn(hard, [cmd('road', ENGINEER, u, v)]);
    assert.deepEqual([shelf(hard).lumber, shelf(hard).castIron], [9, 9]);
    for (let left = turns - 1; left > 0; left--) {
      assert.deepEqual([civ(hard).roads.length, civ(hard).works[0]!.turnsLeft], [0, left]);
      hard = turn(hard);
    }
    assert.deepEqual([civ(hard).roads.length, civ(hard).works.length], [1, 0], `(${x},${y}) — (${u},${v})`);
  }
});

test('Г20а: достроив дорогу, инженер переходит на её дальний конец, даже если там свой отряд', () => {
  const game = solo();
  const done = turn(game, [cmd('road', ENGINEER, 4, 3)]);
  assert.equal(unit(done, ENGINEER)!.cell, at(game, 4, 3));
  // Строитель в тот же ход встал на дальний конец: инженер приходит к нему.
  const met = turn(game, [cmd('road', ENGINEER, 4, 3), cmd('move', BUILDER, 4, 3)]);
  assert.deepEqual([civ(met).roads.length, unit(met, ENGINEER)!.cell, unit(met, BUILDER)!.cell], [1, at(game, 4, 3), at(game, 4, 3)]);
  assert.equal(reason(met, cmd('move', ENGINEER, 4, 4)), null); // назад по готовой дороге — просто переход
  // Через горы стройка идёт три хода, и всё это время инженер стоит на своей клетке.
  let hard = turn(game, [cmd('move', ENGINEER, 5, 3)]);
  hard = turn(hard, [cmd('road', ENGINEER, 6, 4)]);
  assert.equal(unit(hard, ENGINEER)!.cell, at(game, 5, 3));
  hard = turn(turn(hard));
  assert.equal(unit(hard, ENGINEER)!.cell, at(game, 6, 4));
});

test('Г21: порт ставится у моря или реки, кроме холмов и гор, за 5 досок и 5 чугуна, срок 2 хода', () => {
  let game = turn(solo(), [cmd('move', ENGINEER, 5, 3)]); // пашня на реке
  game = turn(game, [cmd('port', ENGINEER)]);
  assert.deepEqual([civ(game).ports.length, civ(game).works[0]!.turnsLeft, shelf(game).lumber], [0, 1, 5]);
  assert.equal(shelf(game).castIron, 5);
  game = turn(game);
  assert.deepEqual(civ(game).ports, [at(game, 5, 3)]);
  assert.equal(reason(game, cmd('port', ENGINEER)), 'порт уже есть');
  assert.equal(reason(solo(), cmd('port', ENGINEER)), 'порт уже есть'); // столица порт всегда
  assert.equal(reason(turn(solo(), [cmd('move', ENGINEER, 6, 4)]), cmd('port', ENGINEER)), 'холмы или горы'); // горы на реке
  assert.equal(reason(turn(solo(), [cmd('move', ENGINEER, 2, 6)]), cmd('port', ENGINEER)), 'холмы или горы');
  assert.equal(reason(turn(solo(), [cmd('move', ENGINEER, 3, 5)]), cmd('port', ENGINEER)), 'нет воды рядом');
  assert.equal(reason(turn(solo(), [cmd('move', ENGINEER, 1, 4)]), cmd('port', ENGINEER)), null); // кустарник у моря
});

test('Г22: стройка начинается на ход после прихода инженера на клетку', () => {
  const result = resolveTurn(solo(), [cmd('move', ENGINEER, 4, 3), cmd('road', ENGINEER, 5, 3)]);
  assert.equal(unit(result.game, ENGINEER)!.cell, at(result.game, 4, 3));
  assert.equal(civ(result.game).roads.length, 0);
  assert.equal(shelf(result.game).lumber, 10);
  assert.deepEqual(civ(turn(result.game, [cmd('road', ENGINEER, 5, 3)])).roads.length, 1);
});

test('Г23: дорога не выходит за границу своей державы', () => {
  const game = turn(duo(), [cmd('move', ENGINEER, 4, 3)]);
  assert.equal(reason(game, cmd('road', ENGINEER, 5, 3)), 'чужая клетка');
  assert.equal(reason(game, cmd('road', ENGINEER, 4, 2)), null);
});

test('Г24: дорога через реку ставится как обычная', () => {
  const game = solo();
  assert.ok(game.board.cells[at(game, 4, 4)]!.river && game.board.cells[at(game, 5, 4)]!.river);
  assert.equal(civ(turn(game, [cmd('road', ENGINEER, 5, 4)])).roads.length, 1);
});

test('Г30: разведка бесплатна; в начале следующего хода держава знает, есть ли месторождение и какое', () => {
  let game = turn(solo(), [cmd('move', EXPLORER, 2, 5)]);
  const hill = at(game, 2, 5);
  assert.equal(reason(turn(solo(), [cmd('move', EXPLORER, 5, 3)]), cmd('prospect', EXPLORER)), 'не клетка руды');
  assert.equal(hill in civ(game).surveys.portugal!, false);
  game = turn(game, [cmd('prospect', EXPLORER)]);
  assert.equal(civ(game).surveys.portugal![hill], civ(game).deposits[hill] ?? null);
  assert.deepEqual([shelf(game).lumber, shelf(game).castIron], [10, 10]);
  assert.equal(reason(game, cmd('prospect', EXPLORER)), 'уже разведана');
});

test('Г31: найденное видит только держава, которая разведала', () => {
  let game = duo({}, seedWhere(true));
  game = turn(turn(game, [cmd('move', EXPLORER, 2, 5)]), [cmd('prospect', EXPLORER)]);
  assert.deepEqual(Object.keys(knownDeposits(civ(game), 'portugal')), [String(at(game, 2, 5))]);
  assert.deepEqual(knownDeposits(civ(game), 'spain'), {});
});

test('Г32: открытие Нового Света тем же отрядом', { todo: 'этап 9' }, () => {});

test('О1: строитель, инженер и старатель стоят одинаково: $500 и 3 бумаги', () => {
  for (const kind of ['builder', 'engineer', 'explorer']) {
    const game = solo();
    const spent = turn(game, [hire(kind)]);
    assert.deepEqual([shelf(game).money - shelf(spent).money, shelf(game).paper - shelf(spent).paper], [500, 3], kind);
  }
  assert.equal(reason(solo(), hire('spy')), 'нет такого вида отряда');
  assert.equal(reason(solo({ stock: { start: { money: 499, paper: 3 } } }), hire('builder')), 'не хватает денег');
  assert.equal(reason(solo({ stock: { start: { money: 500, paper: 2 } } }), hire('builder')), 'не хватает бумаги');
});

test('О2: отряд не занимает рабочего: купить его можно и без ткани, цена — только деньги и бумага', () => {
  const game = turn(solo({ stock: { start: { money: 500, paper: 3 } } }), [hire('engineer')]);
  assert.equal(civ(game).units.length, 4);
  assert.deepEqual([shelf(game).money, shelf(game).paper], [0, 0]);
  assert.equal(ind(game).workers.portugal!.peasant.total, 4);
});

test('О3: цена списывается при приказе, отряд появляется в конце хода и слушается со следующего', () => {
  const early = cmd('move', 'portugal-builder-2', 5, 3);
  assert.equal(reason(solo(), early), 'нет такого отряда');
  const result = resolveTurn(solo(), [hire('builder'), early]);
  const order = result.events.map((e) => e.type);
  assert.ok(order.indexOf('stock/spent') < order.indexOf('transport/shipped'));
  assert.ok(order.indexOf('civilians/hired') > order.indexOf('stock/received'));
  assert.equal(unit(turn(result.game, [early]), 'portugal-builder-2')!.cell, at(result.game, 5, 3));
});

test('О4: отряд встаёт в столицу, а если занята — на ближайшую свободную свою клетку суши, выше и левее', () => {
  const second = 'portugal-builder-2';
  // Инженер уходит в тот же ход: место выбирается после переходов.
  const left = turn(solo(), [hire('builder'), cmd('move', ENGINEER, 5, 3)]);
  assert.equal(unit(left, second)!.cell, at(left, 4, 4));
  // Столица занята инженером; из соседей свободны (3,3), (4,3), (3,5), (4,5).
  const busy = turn(solo(), [hire('builder')]);
  assert.equal(unit(busy, second)!.cell, at(busy, 3, 3));
  // Чужая клетка не годится: единственная область Испании — 3, и отряд остаётся в ней.
  const spain = turn(duo(), [hire('builder', 'spain')]);
  assert.equal(spain.board.cells[unit(spain, 'spain-builder-2')!.cell]!.province, 3);
  // Вся земля занята: отказ до хода, а в ходе лишний приказ отпадает и ничего не стоит.
  const full = (free: number): Game => {
    const game = duo({ stock: { start: { money: 2000, paper: 12 } } });
    const state = structuredClone(civ(game));
    const land = game.board.cells.filter((c) => [1, 2, 4, 5].includes(c.province) && !state.units.some((u) => u.cell === c.id));
    land.slice(free).forEach((c, i) => state.units.push({ id: `portugal-explorer-${i + 10}`, power: 'portugal', kind: 'explorer', cell: c.id, asleep: true }));
    return patch(game, 'civilians', state);
  };
  assert.equal(reason(full(0), hire('builder')), 'нет свободной своей клетки');
  const tight = resolveTurn(full(1), [hire('builder'), hire('engineer')]);
  assert.deepEqual(tight.events.filter((e) => e.type === 'civilians/orderDropped').map((e) => e.data), [{ order: hire('engineer'), reason: 'нет свободной своей клетки' }]);
  assert.equal(shelf(tight.game).money, 1500);
});

test('О5: за ход можно купить сколько угодно отрядов, один приказ — один отряд', () => {
  const result = resolveTurn(solo(), [hire('builder'), hire('builder'), hire('explorer')]);
  // Бумаги 6: хватило на два.
  assert.deepEqual(civ(result.game).units.map((u) => u.id).slice(3), ['portugal-builder-2', 'portugal-builder-3']);
  assert.deepEqual(result.events.filter((e) => e.type === 'civilians/orderDropped').map((e) => e.data), [{ order: hire('explorer'), reason: 'не хватило денег или бумаги' }]);
  // Имя распущенного первого строителя не достаётся новому, пока есть строители с номером больше.
  const next = turn(patch(result.game, 'stock', { portugal: { ...shelf(result.game), money: 500, paper: 3 } }), [cmd('disband', BUILDER), hire('builder')]);
  assert.deepEqual(civ(next).units.filter((u) => u.kind === 'builder').map((u) => u.id), ['portugal-builder-2', 'portugal-builder-3', 'portugal-builder-4']);
});

test('Г33: рудник на земле, ставшей своей, разведывать не нужно; клетку руды без постройки ищет исследователь', () => {
  const bare = duo();
  const ores = bare.board.cells.filter((c) => c.province === 3 && c.terrain?.needsSurvey);
  assert.ok(ores.length >= 2, 'в области 3 две клетки руды');
  const [mine, wild] = [ores[0]!.id, ores[1]!.id];
  const land = civ(bare);
  const start = patch(bare, 'civilians', { ...land, levels: { ...land.levels, [mine]: 1, [wild]: 0 }, deposits: { ...land.deposits, [mine]: 'iron' } });
  // Пока область у Испании, Португалия не знает, что в руднике.
  assert.equal(civ(turn(start)).surveys.portugal![mine], undefined);
  const taken = patch(start, 'politics', { ...pol(start), owners: { ...pol(start).owners, 3: 'portugal' } });
  const game = turn(taken);
  assert.equal(civ(game).surveys.portugal![mine], 'iron');
  assert.equal(knownDeposits(civ(game), 'portugal')[mine], 'iron');
  assert.equal(civ(game).surveys.portugal![wild], undefined);
});
