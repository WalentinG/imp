// Промышленность: правила Р1–Р8, Л1–Л11, Е1–Е13, Д2, Д4, Х1–Х4 свода, по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RECIPES, RECIPE_IDS, type Bundle, type Good, type TechId } from '../src/content/index.ts';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { laborOf, type Crew } from '../src/modules/industry/api.ts';
import { feed } from '../src/modules/industry/feed.ts';
import { civ, duo, fleet, ind, patch, research, shelf, solo, staff, turn } from './helpers.ts';

const produce = (plan: Record<string, unknown>): Order => ({ power: 'portugal', order: 'produce', plan });
const train = (plan: Record<string, unknown>): Order => ({ power: 'portugal', order: 'train', plan });
const recruit = (count: unknown): Order => ({ power: 'portugal', order: 'recruit', count });
const hire: Order = { power: 'portugal', order: 'hire', kind: 'builder' };

/** Науки всех рецептов и всех уровней рабочих. */
const ALL: TechId[] = ['cottonWeaving', 'crucibleProcess', 'sugarRefining', 'cigarProduction', 'hatProduction', 'apprenticeWorkers', 'trainedJourneymen', 'masterArtisans'];
/** Партия, где всё открыто, со своим стартовым складом. */
const open = (start: Bundle = {}): Game => solo({ technology: { known: ALL }, ...fleet(0), stock: { start } });
const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
const event = (game: Game, orders: Order[], type: string): any => resolveTurn(game, orders).events.find((e) => e.type === type)?.data;
const made = (game: Game, orders: Order[] = []): Bundle => event(game, orders, 'industry/produced')?.goods ?? {};
const labor = (game: Game): number => laborOf(ind(game).workers.portugal!);
const crew = (total: number, sick = 0): Crew => ({ total, sick });
const crews = (peasant = 0, apprentice = 0, journeyman = 0, master = 0) => ({ peasant: crew(peasant), apprentice: crew(apprentice), journeyman: crew(journeyman), master: crew(master) });
const totals = (game: Game): number[] => Object.values(ind(game).workers.portugal!).map((c) => c.total);

test('Р1: материал делается из двух единиц сырья по таблице рецептов', () => {
  const table: Record<string, [Bundle, Good]> = {
    lumber: [{ timber: 2 }, 'lumber'], paper: [{ timber: 2 }, 'paper'], castIron: [{ iron: 2 }, 'castIron'], clothWool: [{ wool: 2 }, 'cloth'], bronze: [{ copper: 1, tin: 1 }, 'bronze'],
    clothCotton: [{ cotton: 2 }, 'cloth'], steel: [{ iron: 1, coal: 1 }, 'steel'], sugar: [{ sugarCane: 2 }, 'sugar'], cigars: [{ tobacco: 2 }, 'cigars'], hats: [{ furs: 2 }, 'hats'],
  };
  assert.deepEqual(Object.keys(table), RECIPE_IDS);
  for (const [id, [input, output]] of Object.entries(table)) {
    const result = resolveTurn(open(input), [produce({ [id]: 1 })]);
    assert.deepEqual(result.events.find((e) => e.type === 'industry/produced')!.data, { power: 'portugal', goods: { [output]: 1 } }, id);
    assert.deepEqual(result.events.find((e) => e.type === 'stock/spent')!.data, { id: `industry:produce:portugal:${id}`, power: 'portugal', cost: input }, id);
  }
  assert.equal(reason(open(), produce({ gold: 1 })), 'нет рецепта gold');
  assert.equal(reason(open({ timber: 2 }), produce({ paper: 0.5 })), 'число для paper не целое или меньше нуля');
});

test('Р2: единица сырья требует 1 труда, материал стоит 2', () => {
  for (const id of RECIPE_IDS) assert.equal(RECIPES[id].labor, 2);
  assert.equal(reason(open({ timber: 8 }), produce({ paper: 2 })), null); // 4 крестьянина — 4 труда
  assert.equal(reason(open({ timber: 8 }), produce({ paper: 3 })), 'не хватает труда');
});

test('Р3: выпуск ограничен только сырьём и трудом', () => {
  const game = staff(open({ timber: 200 }), { peasant: 200 });
  assert.deepEqual(made(game, [produce({ paper: 100 })]), { paper: 100 });
  assert.equal(reason(game, produce({ paper: 60, lumber: 41 })), 'не хватает сырья');
});

test('Р4: сырьё списывается при приказе, готовое приходит в конце хода', () => {
  const result = resolveTurn(open({ timber: 5 }), [produce({ paper: 2 })]);
  const types = result.events.map((e) => e.type);
  assert.ok(types.indexOf('stock/spent') < types.indexOf('industry/produced'));
  assert.ok(types.indexOf('industry/produced') < types.indexOf('stock/received'));
  assert.deepEqual([shelf(result.game).timber, shelf(result.game).paper], [1, 2]);
});

test('Р5: из сделанного в этом ходу нельзя в этом же ходу нанимать', () => {
  const game = open({ wool: 2, cloth: 1 });
  assert.equal(reason(game, recruit(1)), 'не хватает ткани');
  const next = turn(game, [produce({ clothWool: 1 })]);
  assert.equal(reason(next, recruit(1)), null);
});

test('Р6: закрытый рецепт недоступен, открывает его наука', () => {
  assert.equal(reason(solo(), produce({ steel: 1 })), 'рецепт steel закрыт, нужна наука');
  assert.equal(reason(solo({ technology: { known: ['crucibleProcess'] }, stock: { start: { iron: 1, coal: 1 } } }), produce({ steel: 1 })), null);
});

test('Р7: план держится, пока его не сменят; чего не выпустить, урезается, а план остаётся', () => {
  let game = turn(open({ timber: 6 }), [produce({ paper: 2 })]);
  const second = resolveTurn(game, []); // древесины осталось на одну бумагу
  assert.deepEqual(second.events.find((e) => e.type === 'industry/cut')!.data, { power: 'portugal', recipe: 'paper', planned: 2, count: 1 });
  game = turn(second.game); // древесины нет вовсе
  assert.equal(shelf(game).paper, 3);
  assert.deepEqual(ind(game).plans.portugal, { paper: 2 });
  // Отклонённый приказ план не меняет, пустой — снимает.
  assert.deepEqual(ind(turn(game, [produce({ lumber: 1 })], false)).plans.portugal, { paper: 2 });
  assert.deepEqual(ind(turn(game, [produce({})])).plans.portugal, {});
});

test('Р8: неиспользованный труд пропадает', () => {
  const game = turn(turn(open({ timber: 40 })));
  assert.equal(reason(game, produce({ paper: 2 })), null);
  assert.equal(reason(game, produce({ paper: 3 })), 'не хватает труда');
});

test('Л1: труд за ход — крестьянин 1, подмастерье 4, ремесленник 6, мастер 8', () => {
  const each = [{ peasant: 1 }, { apprentice: 1 }, { journeyman: 1 }, { master: 1 }].map((who) => labor(staff(solo(), who)));
  assert.deepEqual(each, [1, 4, 6, 8]);
});

test('Л2: в начале у державы 4 крестьянина', () => {
  assert.deepEqual(ind(duo()).workers, { portugal: crews(4), spain: crews(4) });
});

test('Л3: нанимают только крестьян, по 2 ткани за каждого', () => {
  const game = turn(solo(), [recruit(2)]);
  assert.deepEqual(totals(game), [6, 0, 0, 0]);
  assert.equal(shelf(game).cloth, 0);
  assert.equal(reason(solo(), recruit(3)), 'не хватает ткани');
  for (const bad of [0, 1.5, '1']) assert.equal(reason(solo(), recruit(bad)), 'число не целое или меньше 1');
});

test('Л4: нанятый появляется в конце хода: работает и ест со следующего', () => {
  const game = open({ cloth: 2, timber: 10 });
  const result = resolveTurn(game, [recruit(1)]);
  const eaten = (events: typeof result.events) => Object.values((events.find((e) => e.type === 'industry/fed')!.data as { eaten: Bundle }).eaten).reduce((a, b) => a + b, 0);
  assert.equal(eaten(result.events), 4);
  assert.equal(eaten(resolveTurn(result.game, []).events), 5);
  assert.deepEqual([labor(game), labor(result.game)], [4, 5]);
});

test('Л5: предела найма нет, только ткань', () => {
  assert.equal(totals(turn(open({ cloth: 200 }), [recruit(100)]))[0], 104);
});

test('Л6: обучение поднимает рабочего на один уровень за раз', () => {
  const rich = open({ paper: 99, money: 9999 });
  assert.equal(reason(rich, train({ journeyman: 1 })), 'столько рабочих предыдущего уровня нет');
  assert.equal(reason(rich, train({ peasant: 1 })), 'нет уровня peasant');
  // Новый подмастерье в тот же ход ремесленником не становится.
  const game = turn(staff(rich, { peasant: 2, apprentice: 1 }), [train({ apprentice: 2, journeyman: 1 })]);
  assert.deepEqual(totals(game), [0, 2, 1, 0]);
});

test('Л7: обучение стоит 1 бумагу и $100, 5 и $500, 10 и $1000', () => {
  const price = { apprentice: [1, 100], journeyman: [5, 500], master: [10, 1000] } as const;
  for (const [level, [paper, money]] of Object.entries(price)) {
    const with_ = (start: Bundle) => staff(open(start), { peasant: 1, apprentice: 1, journeyman: 1 });
    const after = turn(with_({ paper, money }), [train({ [level]: 1 })]);
    assert.deepEqual([shelf(after).paper, shelf(after).money], [0, 0], level);
    assert.equal(reason(with_({ paper: paper - 1, money }), train({ [level]: 1 })), 'не хватает бумаги');
    assert.equal(reason(with_({ paper, money: money - 1 }), train({ [level]: 1 })), 'не хватает денег');
  }
});

test('Л8: кто учится, в этот ход не работает; новый труд — со следующего хода', () => {
  const game = open({ timber: 20, paper: 1, money: 100, sugar: 1 });
  const result = resolveTurn(game, [train({ apprentice: 1 }), produce({ lumber: 2 })]);
  assert.deepEqual(result.events.find((e) => e.type === 'industry/produced')!.data, { power: 'portugal', goods: { lumber: 1 } }); // 3 труда вместо 4
  assert.equal(labor(result.game), 3 + 4);
});

test('Л9: учить можно больного; больные идут первыми, болезнь не проходит', () => {
  const rich = { paper: 20, money: 2000, timber: 20 };
  // Двое из трёх подмастерьев больны, один учится: здоровый остаётся работать.
  const game = staff(open(rich), { apprentice: [3, 2] });
  assert.deepEqual(made(game, [train({ journeyman: 1 }), produce({ paper: 2 })]), { paper: 2 });
  // Роскоши нет: все трое больны и после обучения, в том числе новый ремесленник.
  const after = ind(turn(game, [train({ journeyman: 1 })])).workers.portugal!;
  assert.deepEqual([after.apprentice, after.journeyman], [crew(2, 2), crew(1, 1)]);
});

test('Л10: уровни рабочих открывает наука, без неё — только крестьяне', () => {
  assert.equal(reason(solo(), train({ apprentice: 1 })), 'уровень apprentice закрыт, нужна наука');
  const two = solo({ technology: { known: ['apprenticeWorkers'] } });
  assert.equal(reason(two, train({ apprentice: 1 })), null);
  assert.equal(reason(two, train({ journeyman: 1 })), 'уровень journeyman закрыт, нужна наука');
});

test('Л11: уволить или понизить рабочего нельзя', () => {
  assert.equal(reason(solo(), recruit(-1)), 'число не целое или меньше 1');
  assert.equal(reason(staff(open(), { apprentice: 1 }), train({ apprentice: -1 })), 'число для apprentice не целое или меньше нуля');
});

test('Е1: каждый рабочий съедает 1 единицу еды за ход: зерно, мясо или рыбу', () => {
  const { eaten, died } = feed(crews(3, 1, 1, 1), {}, { grain: 2, meat: 2, fish: 2, wool: 9, sugar: 9 });
  assert.deepEqual([eaten.grain, eaten.meat, eaten.fish, eaten.wool, died], [2, 2, 2, undefined, 0]);
});

test('Е2: берётся еда, которой больше; при равенстве — зерно, мясо, рыба', () => {
  assert.deepEqual(feed(crews(3), {}, { grain: 1, meat: 1, fish: 4 }).eaten, { fish: 3 });
  assert.deepEqual(feed(crews(2), {}, { grain: 3, meat: 3, fish: 3 }).eaten, { grain: 1, meat: 1 });
});

test('Е3: едят в фазе поступления: сначала привезённое в этот ход, потом запас', () => {
  assert.deepEqual(feed(crews(3), { fish: 2 }, { grain: 50 }).eaten, { fish: 2, grain: 1 });
  // Запаса еды нет, столица привозит 7: сыты четверо, остаток ложится на склад.
  const game = turn(open());
  assert.deepEqual(totals(game), [4, 0, 0, 0]);
  assert.equal(shelf(game).grain + shelf(game).meat + shelf(game).fish, 7 - 4);
});

test('Е4: если еды мало, первыми едят высшие уровни', () => {
  const { workers } = feed(crews(2, 2, 2, 2), { grain: 3 }, { meat: 2 });
  assert.deepEqual(Object.values(workers).map((c) => c.total), [0, 1, 2, 2]);
});

test('Е5: кто не поел, умирает в этот же ход', () => {
  const result = resolveTurn(staff(open(), { peasant: 10 }), []); // привезут 7
  assert.equal((result.events.find((e) => e.type === 'industry/fed')!.data as { died: number }).died, 3);
  assert.deepEqual(totals(result.game), [7, 0, 0, 0]);
});

test('Е6: больной всё равно ест', () => {
  assert.deepEqual(feed({ ...crews(), apprentice: crew(2, 2) }, {}, { grain: 5 }).eaten, { grain: 2 });
});

test('Е7: больной, который поел и получил роскошь, в следующий ход здоров', () => {
  const game = staff(open({ sugar: 1 }), { apprentice: [2, 2] });
  assert.equal(labor(game), 0);
  assert.equal(labor(turn(game)), 4);
});

test('Е8: обученному нужна 1 роскошь за ход: сахар, сигары, шляпа; годится и любая другая', () => {
  const own = feed(crews(1, 1, 1, 1), {}, { grain: 9, sugar: 5, cigars: 5, hats: 5 });
  assert.deepEqual([own.eaten.sugar, own.eaten.cigars, own.eaten.hats], [1, 1, 1]);
  const any = feed(crews(1, 1, 1, 1), {}, { grain: 9, sugar: 5 });
  assert.equal(any.eaten.sugar, 3);
  assert.ok(Object.values(any.workers).every((c) => c.sick === 0));
});

test('Е9: роскошь — со склада и из привезённого, сделанная в этот ход не годится; сперва своя, потом любая с мастеров', () => {
  assert.equal(feed(crews(0, 1), { sugar: 1 }, { grain: 1 }).workers.apprentice.sick, 0);
  const { workers } = feed(crews(0, 1, 1, 1), {}, { grain: 9, sugar: 2 });
  assert.deepEqual([workers.apprentice.sick, workers.journeyman.sick, workers.master.sick], [0, 1, 0]);
  const game = turn(staff(open({ sugarCane: 2 }), { apprentice: 1 }), [produce({ sugar: 1 })]);
  assert.equal(ind(game).workers.portugal!.apprentice.sick, 1);
  assert.equal(shelf(game).sugar, 1);
});

test('Е10: обученный без роскоши болен и в следующий ход не даёт труда, но не умирает', () => {
  let game = staff(open(), { peasant: 1, apprentice: 2 });
  assert.equal(labor(game), 9);
  for (let i = 0; i < 5; i++) game = turn(game);
  assert.deepEqual(ind(game).workers.portugal, { ...crews(1), apprentice: crew(2, 2) });
  assert.equal(labor(game), 1);
});

test('Е11: еда хранится на складе без срока и без предела', () => {
  let game = staff(open({ grain: 1000 }), {});
  for (let i = 0; i < 10; i++) game = turn(game);
  assert.equal(shelf(game).grain, 1000 + 2 * 10);
});

test('Е13: области кормят по одному рабочему, лишняя область еды не даёт; без настройки едят все', () => {
  assert.deepEqual(feed(crews(4), {}, { grain: 9 }, 3).eaten, { grain: 1 });
  assert.deepEqual([feed(crews(4), {}, {}, 3).died, feed(crews(4), {}, {}, 9).died, feed(crews(4), {}, {}).died], [1, 0, 4]);
  assert.deepEqual(feed(crews(2), {}, { grain: 9 }, 9).eaten, {});
});

test('Е12: гражданские отряды не едят', () => {
  const game = staff(solo(), {});
  assert.equal(civ(game).units.length, 3);
  assert.deepEqual(event(game, [], 'industry/fed').eaten, {});
});

test('Д2: деньги тратятся на отряды, обучение и науку, а дороги, наём и производство денег не стоят', () => {
  const game = open({ money: 2000, paper: 9, cloth: 4, timber: 4, lumber: 9, castIron: 9 });
  const road = { power: 'portugal', order: 'road', unit: 'portugal-engineer-1', x: 4, y: 3 };
  assert.equal(shelf(turn(game, [road, recruit(2), produce({ paper: 2 })])).money, 2000);
  assert.equal(shelf(turn(game, [hire, train({ apprentice: 1 }), research({ sawMill: 20 })])).money, 2000 - 500 - 100 - 20);
});

test('Д4: доходов и налогов на этом этапе нет', () => {
  let game = solo();
  for (let i = 0; i < 10; i++) game = turn(game);
  assert.equal(shelf(game).money, 2500);
});

test('Х1: отряды оплачиваются раньше промышленности', () => {
  const result = resolveTurn(open({ money: 500, paper: 3 }), [train({ apprentice: 1 }), hire]);
  assert.equal(civ(result.game).units.length, 4);
  assert.deepEqual(totals(result.game), [4, 0, 0, 0]);
});

test('Х2: труд — сначала без учеников, потом рецептам по порядку таблицы; план урезается', () => {
  const game = staff(open({ timber: 20, wool: 20, paper: 1, money: 100 }), { peasant: 6 });
  const result = resolveTurn(game, [produce({ clothWool: 1, paper: 2 }), train({ apprentice: 1 })]); // 5 труда: бумага 2, на ткань не осталось
  assert.deepEqual(result.events.find((e) => e.type === 'industry/produced')!.data, { power: 'portugal', goods: { paper: 2 } });
  assert.deepEqual(result.events.filter((e) => e.type === 'industry/cut').map((e) => e.data), [{ power: 'portugal', recipe: 'clothWool', planned: 1, count: 0 }]);
  // Общее сырьё достаётся верхнему рецепту таблицы: древесины прибыло 6 вместо 8.
  const planned = turn(staff(open({ timber: 8 }), { peasant: 8 }), [produce({ lumber: 2, paper: 2 })]);
  const short = patch(planned, 'stock', { portugal: { ...shelf(planned), timber: 6 } });
  assert.deepEqual(made(short), { lumber: 2, paper: 1 });
});

test('Х3: обучение и партия найма оплачиваются целиком или никак', () => {
  // Отряд забирает 3 из 4 бумаг: на двух подмастерьев не хватает, не учится никто.
  const game = open({ money: 2000, paper: 4, cloth: 5 });
  const result = resolveTurn(game, [hire, train({ apprentice: 2 }), recruit(2)]);
  assert.deepEqual(totals(result.game), [6, 0, 0, 0]);
  assert.deepEqual([shelf(result.game).paper, shelf(result.game).cloth], [1, 1]);
  assert.equal(reason(game, recruit(3)), 'не хватает ткани');
});

test('Х4: если склад отказал в обучении, рабочие остаются на уровне, но ход пропускают', () => {
  const game = open({ money: 500, paper: 3, timber: 20 });
  const result = resolveTurn(game, [hire, train({ apprentice: 2 }), produce({ lumber: 2 })]);
  assert.ok(result.events.some((e) => e.type === 'stock/refused'));
  assert.deepEqual(result.events.find((e) => e.type === 'industry/produced')!.data, { power: 'portugal', goods: { lumber: 1 } }); // работали двое
  assert.deepEqual(totals(result.game), [4, 0, 0, 0]);
});

test('из двух одинаковых приказов промышленности действует первый', () => {
  const result = resolveTurn(solo(), [recruit(1), recruit(2)]);
  assert.equal(totals(result.game)[0], 5);
  assert.deepEqual(result.events.find((e) => e.type === 'industry/orderDropped')!.data, { order: recruit(2), reason: 'такой приказ уже отдан' });
});
