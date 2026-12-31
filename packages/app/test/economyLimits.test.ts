import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LINE, RECIPES, REGIMENTS, SHIP_KINDS, TECHS } from '@imp/rules/content';
import type { Shelf } from '@imp/rules/modules/stock';
import { check, seenOf } from '../src/draft.ts';
import { FLEET, GROUPS } from '../src/economyKinds.ts';
import { fits, leftOf, reach, stockLeft, withMade } from '../src/economyLimits.ts';
import { planOf, withCount, type Line } from '../src/economyOrders.ts';
import { begin, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

/** Партия с заданным складом, науками и планом прошлого хода. */
function party(goods: Partial<Shelf>, { known = [], plan = {} }: { known?: readonly string[]; plan?: Record<string, number> } = {}): Party {
  const found = findWorld(1);
  const start = begin(found, found.made.options.powers[0]!);
  const state = structuredClone(start.game.state) as any;
  Object.assign(state.modules.stock[start.me], goods);
  state.modules.technology[start.me].known.push(...known);
  state.modules.industry.plans[start.me] = plan;
  return { ...start, game: { ...start.game, state } };
}

test('Хозяйство: ползунок — предел по сырью, а дальше остатка сырья и труда не идёт', () => {
  const { draft, me, ...rest } = party({ timber: 12, iron: 2 }); // труда 4
  const seen = seenOf({ me, ...rest });
  assert.deepEqual(reach(seen, draft, me, 'lumber'), { top: 6, can: 2, by: 'labor' });
  const made = withMade(seen, draft, me, 'lumber', 1);
  assert.deepEqual(reach(seen, made, me, 'paper'), { top: 6, can: 1, by: 'labor' });
  assert.deepEqual(reach(seen, made, me, 'castIron'), { top: 1, can: 1, by: 'labor' });
  assert.equal(leftOf(seen, made, me, 'timber'), 10);
});

test('Хозяйство: план прошлого хода больше склада — правка одной строки снимает лишнее у других, и приказ проходит', () => {
  const p = party({ timber: 2, iron: 0 }, { plan: { lumber: 1, paper: 1, castIron: 1 } });
  const seen = seenOf(p);
  assert.equal(stockLeft(seen, p.draft, p.me).find(([good]) => good === 'iron')?.[1], -2);
  assert.equal(reach(seen, p.draft, p.me, 'lumber').can, 1);
  const next = withMade(seen, p.draft, p.me, 'lumber', 1);
  assert.deepEqual(planOf(seen, next, p.me), { lumber: 1 });
  assert.ok(next.every((order) => check(seen, order).ok));
});

test('Хозяйство: «+» считает все приказы вместе — ткань и крестьяне на всех одни', () => {
  const p = party({ cloth: 3 });
  const seen = seenOf(p);
  const levies: Line = { order: 'enlist', of: 'levies' };
  const recruit: Line = { order: 'recruit', of: '' };
  const draft = withCount(seen, p.draft, p.me, recruit, 1);
  assert.equal(fits(seen, draft, p.me, levies, 1), true);
  assert.equal(fits(seen, draft, p.me, levies, 2), false);
  assert.equal(fits(seen, withCount(seen, draft, p.me, levies, 1), p.me, recruit, 2), false);
  const many = party({ cloth: 30, paper: 30 }, { known: ['apprenticeWorkers'] });
  const taught = withCount(seenOf(many), many.draft, many.me, { order: 'train', of: 'apprentice' }, 3);
  assert.equal(fits(seenOf(many), taught, many.me, levies, 1), true);
  assert.equal(fits(seenOf(many), taught, many.me, levies, 2), false);
});

test('Хозяйство: один вид на род, на верфи — четыре линии, по кораблю в эпоху, — новейший открытый, иначе самый старый бледным, с наукой; следующих не видно; известны все науки — закрытых нет', () => {
  const p = party({});
  const kinds = GROUPS.Армия.kinds(seenOf(p), p.me);
  const arms = kinds.map(({ of }) => REGIMENTS[of as keyof typeof REGIMENTS].arm);
  assert.equal(new Set(arms).size, arms.length);
  assert.ok(kinds.some(({ of, tech }) => of === 'levies' && !tech) && !kinds.some(({ of }) => of === 'calivermen'));
  assert.deepEqual(arms, [...LINE]);
  assert.deepEqual(kinds.filter(({ tech }) => tech).map(({ of }) => of), ['harquebusiers', 'horseArtillery']);
  const ships = GROUPS.Флот.kinds(seenOf(p), p.me).map(({ of, tech }) => `${of}${tech ? '?' : ''}`);
  assert.deepEqual(ships, ['carrack', 'fluyte?', 'sloop?', 'galleon?']);
  const wise = party({}, { known: Object.keys(TECHS) });
  for (const group of Object.values(GROUPS)) assert.ok(group.kinds(seenOf(wise), wise.me).every(({ tech }) => !tech));
  assert.deepEqual(GROUPS.Флот.kinds(seenOf(wise), wise.me).map(({ of }) => of), ['clipper', 'steamship', 'raider', 'ironclad']);
  assert.deepEqual([...FLEET].sort(), [...SHIP_KINDS].sort());
});

test('Склад «Хозяйства»: все товары хозяйства — еда, сырьё, потом изделия; закрытое наукой серое с именем науки, а товар на складе не закрыт', async () => {
  const { shelfWares } = await import('../src/stockShelf.ts');
  const p = party({ cotton: 0, sugar: 3 });
  const wares = shelfWares(seenOf(p), p.draft, p.me);
  const of = (good: string) => wares.find((w) => w.good === good)!;
  assert.ok(wares.findIndex((w) => !w.raw) > wares.filter((w) => w.raw).length - 1);
  assert.ok(['timber', 'iron', 'horses', 'cotton', 'furs'].every((g) => of(g)?.raw));
  assert.ok(['lumber', 'steel', 'hats'].every((g) => of(g) && !of(g).raw));
  assert.equal(of('cotton').shut, true);
  assert.ok(of('cotton').tech);
  assert.equal(of('timber').shut, false);
  assert.equal(of('horses').shut, false);
  assert.equal(of('sugar').shut, false, 'есть на складе — видно числом');
  assert.deepEqual(wares.slice(0, 3).map((w) => [w.good, w.shut]), [['grain', false], ['meat', false], ['fish', false]], 'еда первой');
});

test('Х1: план прошлого хода больше нового склада и труда — к ходу он урезан с последних рецептов, шкалы без минуса', async () => {
  const { fitted } = await import('../src/economyLimits.ts');
  const { shelfWares } = await import('../src/stockShelf.ts');
  const p = party({ timber: 8, iron: 6 }, { plan: { lumber: 3, paper: 3, castIron: 2 } }); // труда 4
  const seen = seenOf(p);
  const draft = fitted(seen, p.draft, p.me);
  assert.deepEqual(planOf(seen, draft, p.me), { lumber: 2 });
  assert.ok(shelfWares(seen, draft, p.me).every((w) => w.n >= 0));
  assert.ok(draft.every((order) => check(seen, order).ok));
  assert.equal(fitted(seen, draft, p.me), draft, 'влезающий план не трогается');
});

test('Шкала рецепта: дальше `can` держит труд — `by` так и говорит', () => {
  const p = party({ timber: 12 });
  const seen = seenOf(p);
  const made = withMade(seen, p.draft, p.me, 'lumber', 2); // весь труд
  assert.deepEqual(reach(seen, made, p.me, 'paper'), { top: 6, can: 0, by: 'labor' });
});

test('У3, Ф2: всё запланированное отнимается сразу — вклад в науку из казны, товар на продажу со склада', () => {
  const on = party({ lumber: 5, money: 1000 });
  const seen = seenOf(on);
  const bare = [{ power: on.me, order: 'research', plan: {} }];
  const [money, lumber] = [leftOf(seen, bare, on.me, 'money'), leftOf(seen, bare, on.me, 'lumber')];
  const draft = [
    { power: on.me, order: 'research', plan: { [Object.keys(TECHS)[0]!]: 20 } },
    { power: on.me, order: 'trade', bids: {}, offers: { lumber: 2 } },
  ];
  assert.equal(leftOf(seen, draft, on.me, 'money'), money - 20);
  assert.equal(leftOf(seen, draft, on.me, 'lumber'), lumber - 2);
});

test('Склад завода показывает все изделия ровно один раз после сырья', async () => {
  const { clothRow } = await import('../src/stockShelf.ts');
  const p = party({ lumber: 7 });
  const row = clothRow(seenOf(p), p.draft, p.me, 'raw');
  const split = row.findIndex((w) => !w.raw);
  assert.ok(split > 0 && row.slice(split).every((w) => !w.raw));
  assert.deepEqual(row.slice(split).map((w) => w.good).sort(), [...new Set(Object.values(RECIPES).map((r) => r.output))].sort());
  assert.equal(row.find((w) => w.good === 'lumber')?.n, 7);
});

test('Завод: зачёркнуто столько сырья, сколько не хватает на первую штуку; рецепт в плане — ничего', async () => {
  const { missing } = await import('../src/economyLimits.ts');
  const lack = (timber: number, made = 0): object => {
    const p = party({ timber });
    const seen = seenOf(p);
    return missing(seen, made ? withMade(seen, p.draft, p.me, 'lumber', made) : p.draft, p.me, 'lumber');
  };
  assert.deepEqual([lack(0), lack(1), lack(2), lack(2, 1)], [{ timber: 2 }, { timber: 1 }, {}, {}]);
});

test('Ш4, Щ3: люди заняты заводом — в полк, на корабль и учиться их не взять; убавил завод — можно; «−» и товары тут ни при чём', async () => {
  const { idleOf } = await import('../src/economyLimits.ts');
  const p = party({ timber: 30, cloth: 30, lumber: 30, iron: 30, castIron: 30, paper: 30, money: 5000 }, { known: ['apprenticeWorkers'] }); // труда 4
  const seen = seenOf(p);
  const lines: Line[] = [{ order: 'enlist', of: 'levies' }, { order: 'build', of: 'carrack' }, { order: 'train', of: 'apprentice' }];
  const full = withMade(seen, p.draft, p.me, 'lumber', reach(seen, p.draft, p.me, 'lumber').can);
  assert.equal(idleOf(seen, full, p.me, 'peasant'), 0);
  for (const line of lines) {
    assert.equal(fits(seen, p.draft, p.me, line, 1), true, line.order);
    assert.equal(fits(seen, full, p.me, line, 1), false, line.order);
  }
  assert.equal(fits(seen, full, p.me, { order: 'recruit', of: '' }, 1), true, 'приём людей с завода не берёт');
  const eased = withMade(seen, full, p.me, 'lumber', 1);
  assert.ok(idleOf(seen, eased, p.me, 'peasant') > 0);
  const hired = withCount(seen, eased, p.me, lines[0]!, idleOf(seen, eased, p.me, 'peasant'));
  assert.equal(fits(seen, hired, p.me, lines[1]!, 1), false);
  assert.equal(reach(seen, hired, p.me, 'lumber').can, 1, 'и завод не заберёт ушедших');
});
