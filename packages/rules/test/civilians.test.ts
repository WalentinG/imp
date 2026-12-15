// Клетки и гражданские отряды: правила К1–К8 и Г1–Г32 свода, по одному тесту на правило.
// К7 (рыба) проверяется в transport.test.ts: её собирает порт.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEPOSITS } from '../src/content/index.ts';
import { resolveTurn, validate, type Game } from '../src/index.ts';
import { knownDeposits, levelOf, yieldOf } from '../src/modules/civilians/api.ts';
import { BUILDER, ENGINEER, EXPLORER, PORTUGAL, at, civ, cmd, duo, patch, pol, shelf, solo, turn, unit } from './helpers.ts';

const reason = (game: Game, order: ReturnType<typeof cmd>): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
const RICH = { stock: { start: { lumber: 40, castIron: 40 } } };
/** Номер партии, в которой на клетке (2,5) руда есть (true) или её нет (false). */
const seedWhere = (lies: boolean): number => {
  for (let seed = 1; seed < 200; seed++) if (at(solo(), 2, 5) in civ(solo({}, seed)).deposits === lies) return seed;
  throw new Error('нет подходящего номера партии');
};

test('К1: вид клетки и её ресурс задаёт сетка, в игре они не меняются', () => {
  let game = turn(solo(), [cmd('move', BUILDER, 5, 3)]);
  game = turn(game, [cmd('improve', BUILDER)]);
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
  game = turn(turn(game, [cmd('move', BUILDER, 2, 4)]), [cmd('improve', BUILDER)]);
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
  rich = turn(rich, [cmd('improve', BUILDER)]);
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

test('Г2: на клетке один гражданский отряд', () => {
  const game = solo();
  assert.equal(new Set(civ(game).units.map((u) => u.cell)).size, 3);
  assert.equal(reason(game, cmd('move', BUILDER, 4, 4)), 'клетка занята');
  const result = resolveTurn(game, [cmd('move', BUILDER, 4, 3), cmd('move', EXPLORER, 4, 3)]);
  assert.equal(unit(result.game, BUILDER)!.cell, at(game, 4, 3));
  assert.equal(unit(result.game, EXPLORER)!.cell, at(game, 5, 4));
  assert.deepEqual(result.events.find((e) => e.type === 'civilians/orderDropped')!.data, { order: cmd('move', EXPLORER, 4, 3), reason: 'клетка занята' });
});

test('Г3: отряд не ест; новый покупается за деньги и бумагу', { todo: 'этап 3: производство и деньги' }, () => {});

test('Г4: отряд ходит только по своей земле; переход на любую свою клетку занимает ход', () => {
  const game = duo();
  assert.equal(reason(game, cmd('move', BUILDER, 5, 3)), 'чужая клетка');
  assert.equal(reason(game, cmd('move', BUILDER, 0, 0)), 'море');
  assert.equal(reason(game, cmd('move', BUILDER, 9, 3)), 'нет такой клетки');
  const far = turn(game, [cmd('move', BUILDER, 5, 0)]); // через всю страну за один ход
  assert.equal(unit(far, BUILDER)!.cell, at(game, 5, 0));
  assert.equal(shelf(far).lumber, 10);
});

test('Г5: если область захвачена, гражданские отряды в ней погибают', () => {
  let game = turn(solo(), [cmd('move', BUILDER, 5, 3)]);
  game = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 3: 'spain' } });
  const result = resolveTurn(game, []);
  assert.equal(unit(result.game, BUILDER), undefined);
  assert.equal(civ(result.game).units.length, 2);
  assert.ok(result.events.some((e) => e.type === 'civilians/died'));
});

test('Г6: отряд можно распустить без возврата затрат, пропустить его ход или усыпить', () => {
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
});

test('Г10: строитель поднимает уровень клетки, на которой стоит, на 1', () => {
  let game = turn(solo(), [cmd('move', BUILDER, 5, 3)]);
  game = turn(game, [cmd('improve', BUILDER)]);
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

test('Г12: до этапа науки предел уровня задаёт настройка партии', () => {
  const game = solo({ civilians: { maxLevel: 1 } });
  assert.equal(reason(game, cmd('improve', BUILDER)), 'предел уровня');
  assert.equal(reason(solo({ civilians: { maxLevel: 2 } }), cmd('improve', BUILDER)), null);
});

test('Г13: срок работы — 1, 2, 3 и 4 хода для уровней 1–4', () => {
  assert.deepEqual(climb().turns, [1, 2, 3, 4]);
});

test('Г14: нельзя улучшать чужую клетку, клетку на пределе, неразведанную руду, клетку без ресурса и без материалов', () => {
  let game = turn(solo(), [cmd('move', BUILDER, 5, 3)]);
  const lost = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 3: 'spain' } });
  assert.equal(reason(lost, cmd('improve', BUILDER)), 'чужая клетка');
  assert.equal(reason(solo({ civilians: { maxLevel: 1 } }), cmd('improve', BUILDER)), 'предел уровня');
  assert.equal(reason(turn(solo(), [cmd('move', BUILDER, 3, 3)]), cmd('improve', BUILDER)), 'руда не разведана');
  assert.equal(reason(turn(solo(), [cmd('move', BUILDER, 6, 2)]), cmd('improve', BUILDER)), 'клетка без ресурса');
  assert.equal(reason(solo({ stock: { start: { lumber: 3, castIron: 9 } } }), cmd('improve', BUILDER)), 'не хватает материалов');
  // Два приказа проходят проверку порознь, а на оба материалов нет: второму отказывает склад.
  game = turn(solo({ stock: { start: { lumber: 1, castIron: 1 } } }), [cmd('move', BUILDER, 5, 3)]);
  const result = resolveTurn(game, [cmd('road', ENGINEER, 4, 3), cmd('improve', BUILDER)]);
  assert.equal(civ(result.game).roads.length, 1);
  assert.equal(levelOf(civ(result.game), at(game, 5, 3)), 0);
  assert.equal(shelf(result.game).lumber, 0);
  assert.equal((result.events.find((e) => e.type === 'civilians/orderDropped')!.data as { reason: string }).reason, 'не хватило материалов');
});

test('Г20: инженер строит дорогу из своей клетки в соседнюю за 1 доску и 1 чугун, срок 1 ход', () => {
  const game = turn(solo(), [cmd('road', ENGINEER, 4, 3)]);
  assert.deepEqual(civ(game).roads, [[at(game, 4, 3), at(game, 4, 4)]]);
  assert.deepEqual([shelf(game).lumber, shelf(game).castIron], [9, 9]);
  assert.equal(civ(game).works.length, 0);
  assert.equal(reason(game, cmd('road', ENGINEER, 4, 3)), 'дорога уже есть');
  assert.equal(reason(game, cmd('road', ENGINEER, 4, 2)), 'не соседняя клетка');
  assert.equal(reason(game, cmd('road', BUILDER, 4, 3)), 'это делает инженер');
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
