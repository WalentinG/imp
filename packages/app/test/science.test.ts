// «Наука»: цель, «Авто», путь, порядок списка и числа проекта с чужими знаниями.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECHS, TECH_IDS, type TechId } from '@imp/rules/content';
import { POLITICS, minorsLeft, type PoliticsState } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TECHNOLOGY, type Advanced, type TechnologyState } from '@imp/rules/modules/technology';
import { PURSE, autoPlan, leftTo, pathTo, scienceMoney, studied } from '../src/autoStudy.ts';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn, loadParty, saveParty, type Party } from '../src/party.ts';
import { science, studyCost, yearOf } from '../src/researchOrders.ts';
import { chronicle } from '../src/scienceAnnals.ts';
import { listed } from '../src/scienceList.ts';
import { goalSteps, pathAround } from '../src/sciencePath.ts';
import type { ScienceScene, TechState } from '../src/scienceParts.ts';
import { projectOf, techPrice } from '../src/scienceSum.ts';
import { techNamed } from '../src/techLink.ts';
import { lessWhy } from '../src/techText.ts';
import { word } from '../src/words.ts';
import { findWorld } from './world.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
/** Та же партия, но в казне `money`. */
const withMoney = (party: Party, money: number): Party => {
  const stock = party.game.state.modules[STOCK] as StockState;
  return { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [STOCK]: { ...stock, [party.me]: { ...stock[party.me]!, money } } } } } };
};
const planOf = (party: Party): Record<string, number> => (party.draft.find((o) => o.order === 'research')?.plan as Record<string, number> | undefined) ?? {};
const planned = (party: Party): string[] => Object.keys((party.draft.find((o) => o.order === 'research')?.plan as object | undefined) ?? {});

test('Наука: «Авто» строит план по пути к цели игрока, после хода он в движке, цель и «Авто» остаются', () => {
  const party = studied(start(), { goal: 'modernForts', auto: true });
  const first = planned(party);
  assert.ok(first.length > 0 && first.every((id) => pathTo('modernForts').includes(id as TechId)));
  const next = endTurn(party);
  assert.deepEqual(next.study, { goal: 'modernForts', auto: true });
  assert.deepEqual(Object.keys(science(seenOf(next), next.me).plan).sort(), first.sort());
});

test('Наука: без «Авто» план не трогается, без цели «Авто» берёт цели бота страны', () => {
  assert.deepEqual(studied(start(), { goal: 'modernForts', auto: false }).draft, []);
  assert.ok(planned(studied(start(), { goal: null, auto: true })).length > 0);
});

test('Наука: изученная цель снимается', () => {
  const party = start();
  const known = science(seenOf(party), party.me).known[0]!;
  assert.equal(studied(party, { goal: known, auto: false }).study.goal, null);
});

test('Наука: цель и «Авто» живут в сохранении', () => {
  const party = studied(start(), { goal: 'bayonet', auto: true });
  assert.deepEqual(loadParty(saveParty(party)).study, party.study);
  const { study: _, ...old } = JSON.parse(saveParty(party));
  assert.deepEqual(loadParty(JSON.stringify(old)).study, { goal: null, auto: false });
});

test('Наука: путь — неизученные предшественники по шагам и что наука открывает', () => {
  const { before, after } = pathAround('modernForts', ['landEnclosure'], false);
  assert.ok(before.includes('siegeEngineering') && before.includes('university') && !before.includes('landEnclosure'));
  assert.ok(after.includes('heavyArtillery') && after.includes('nationalism'));
  assert.equal(leftTo(['landEnclosure'], 'modernForts'), before.length + 1);
  assert.ok(!pathAround('riverboats', [], false).before.includes('furTrapping'));
  assert.ok(pathAround('riverboats', [], true).before.includes('furTrapping'));
});

test('Наука: «Авто» берёт только то, что останется после прочих трат черновика, и оставляет в казне запас', () => {
  const poor = withMoney(start(), 800);
  const minor = minorsLeft(poor.game.state.settings, seenOf(poor).state.modules[POLITICS] as PoliticsState)[0]!;
  const spent = { ...poor, draft: [{ power: poor.me, order: 'consulate', minor }] };
  assert.equal(scienceMoney(spent), 800 - 500 - PURSE);
  const { cost } = autoPlan({ ...spent, study: { goal: 'bayonet', auto: true } });
  assert.ok(cost > 0 && cost <= 800 - 500 - PURSE, String(cost));
});

test('Наука: денег мало — сперва путь к цели, вклад частью, а не всё-или-ничего', () => {
  const plan = planOf(studied(withMoney(start(), PURSE + 30), { goal: 'bayonet', auto: true }));
  const paid = Object.entries(plan).filter(([, n]) => n > 0);
  assert.equal(paid.reduce((sum, [, n]) => sum + n, 0), 30);
  assert.ok(paid.every(([id]) => pathTo('bayonet').includes(id as TechId)));
});

test('Наука: наука пути к цели занимает место чужой цели, которой не хватило денег', () => {
  const party = withMoney(start(), PURSE + 20);
  const tech = party.game.state.modules[TECHNOLOGY] as TechnologyState;
  const busy = { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [TECHNOLOGY]: { ...tech, [party.me]: { ...tech[party.me]!, plan: { landEnclosure: 0, sawMill: 0, superiorHullDesign: 0 } } } } } } };
  const plan = planOf(studied(busy, { goal: 'bayonet', auto: true }));
  assert.equal(Object.keys(plan).length, 3);
  assert.ok('mineEngineering' in plan && Object.keys(plan).filter((id) => id === 'sawMill' || id === 'superiorHullDesign').length === 1);
  assert.equal(plan.landEnclosure, 20);
});

/** Партия, где `tech` знают первые `n` соперников, а своя держава знает ещё и `mine`. */
function wise(tech: TechId, n: number, mine: readonly TechId[] = []): Party {
  const party = withMoney(start(), 5000);
  const all = structuredClone(party.game.state.modules[TECHNOLOGY]) as TechnologyState;
  const rivals = Object.keys(all).filter((p) => p !== party.me);
  for (const p of rivals) all[p]!.known = [...all[p]!.known.filter((id) => id !== tech), ...(rivals.indexOf(p) < n ? [tech] : [])];
  all[party.me]!.known = [...new Set([...all[party.me]!.known, ...mine])];
  return { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [TECHNOLOGY]: all } } } };
}

test('У9, У12, У30, У31: цена, вклад, списанное и срок проекта на экране — те же, что посчитает движок; чужие науки игроку видны', () => {
  const tech: TechId = 'moneyLending';
  let compared = 0;
  for (const [n, mine] of [[0, []], [3, []], [5, ['sawMill', 'printingPress']]] as const) for (const money of [0, 40]) {
    let party = wise(tech, n, [...TECHS[tech].needs, ...mine]);
    const seen = seenOf(party);
    const project = projectOf(seen, party.me, tech, money);
    assert.equal(project.knowers.length, n);
    assert.equal(project.price, (TECHS[tech].price * (100 - 10 * n)) / 100);
    assert.equal(project.help, Math.round((n * project.price) / 100));
    if (!project.gain) {
      assert.equal(project.turns, null);
      continue;
    }
    party = endTurn({ ...party, draft: [{ power: party.me, order: 'research', plan: { [tech]: money } }] });
    const moved = party.events.find((e) => e.type === 'technology/advanced' && (e.data as Advanced).power === party.me)?.data as Advanced | undefined;
    if (moved) {
      compared++;
      assert.deepEqual([moved.gain, moved.paid], [project.gain, project.pay], `знают ${n}, вклад ${money}`);
    }
    if (money && n === 5) {
      for (let turn = 1; turn < project.turns! && !science(seenOf(party), party.me).known.includes(tech); turn++) party = endTurn(withMoney(party, 5000));
      assert.ok(science(seenOf(party), party.me).known.includes(tech), `не дольше ${project.turns} ходов`);
    }
  }
  assert.ok(compared >= 3, String(compared));
});

test('У30: чем больше держав знает науку и чем дольше, тем она дешевле; причины — словами', () => {
  const at = (n: number, turn = 1) => {
    const party = wise('sawMill', n);
    return techPrice(seenOf({ ...party, game: { ...party.game, state: { ...party.game.state, turn } } }), party.me, 'sawMill');
  };
  assert.deepEqual([0, 1, 3, 5].map((n) => at(n).price), [200, 180, 140, 100]);
  assert.deepEqual([1, 9, 21, 60].map((turn) => at(3, turn).less), [30, 46, 70, 70]);
  assert.deepEqual(lessWhy(at(3, 9)), ['Знают 3 державы −30%', 'Известна 8 ходов −16%']);
  assert.deepEqual(lessWhy(at(5, 60)), ['Знают 5 держав −50%', 'Известна 59 ходов −40%', 'Вместе не больше 80%']);
  assert.deepEqual(lessWhy(at(1)), ['Знает 1 держава −10%']);
});

test('У31: на последний взнос экран откладывает столько, сколько спишет движок', () => {
  let party = wise('sawMill', 5);
  const tech = party.game.state.modules[TECHNOLOGY] as TechnologyState;
  const own = { ...tech[party.me]!, plan: { sawMill: 40 }, saved: { sawMill: 180 } };
  party = { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [TECHNOLOGY]: { ...tech, [party.me]: own } } } } };
  assert.equal(studyCost(seenOf(party), [], party.me), projectOf(seenOf(party), party.me, 'sawMill', 40).pay);
  assert.equal(studyCost(seenOf(party), [], party.me), 15);
});

test('Наука: в списке сперва открытые, из них — самые дешёвые по нынешней цене, потом закрытые, потом изученные; путь — по шагам до цели', () => {
  const states: Record<string, TechState> = { sawMill: 'known', landEnclosure: 'open', superiorHullDesign: 'open', moneyLending: 'open' };
  const scene = { overseas: false, goal: 'modernForts', known: ['sawMill'], state: (id: TechId) => states[id] ?? 'shut', price: (id: TechId) => ({ price: id === 'moneyLending' ? 120 : id === 'superiorHullDesign' ? 160 : 200, less: 0 }) } as unknown as ScienceScene;
  const all = listed(scene, { look: 'all', branch: null });
  assert.deepEqual(all.slice(0, 3), ['moneyLending', 'superiorHullDesign', 'landEnclosure']);
  assert.equal(all.at(-1), 'sawMill');
  assert.ok(all.length < TECH_IDS.length);
  assert.equal(listed(scene, { look: 'open', branch: null }).length, 3);
  assert.equal(listed(scene, { look: 'way', branch: null }).at(-1), 'modernForts');
});

test('Наука: год изучения — год того хода, когда её открыли', () => {
  let party = start();
  for (let n = 0; n < 3; n++) {
    assert.equal(yearOf(seenOf(party), party.game.state.turn), party.game.state.year);
    party = endTurn(party);
  }
});

test('Наука: летопись — по годам, от новых к старым; известное с начала — последним', () => {
  const years: Record<string, number> = { sawMill: 1510, landEnclosure: 1522, cropRotation: 1522 };
  const known: TechId[] = ['mineEngineering', 'sawMill', 'landEnclosure', 'cropRotation'];
  assert.deepEqual(chronicle({ known, year: (id) => years[id] ?? null }), [[1522, ['cropRotation', 'landEnclosure']], [1510, ['sawMill']], [null, ['mineEngineering']]]);
  assert.deepEqual(chronicle({ known: [], year: () => null }), []);
});

test('Ссылка на науку: по имени находится своя наука, имена не повторяются', () => {
  for (const id of TECH_IDS) assert.equal(techNamed(word('tech', id)), id);
  assert.equal(techNamed(''), undefined);
});

test('Просьба автора: путь к цели — оставшееся и ближайшее изученное, вместе не больше места', () => {
  const goal = TECH_IDS.reduce((a, b) => (pathTo(b).length > pathTo(a).length ? b : a));
  const way = pathTo(goal).filter((id) => id !== goal);
  for (let n = 0; n <= way.length; n++) {
    const known = way.slice(0, n);
    const { learned, done, left, rest } = goalSteps(goal, known, false, 8);
    assert.equal(learned.length + done, n);
    assert.equal(left.length + rest, way.length - n);
    assert.ok(learned.every((id) => known.includes(id)) && left.every((id) => !known.includes(id)));
    assert.ok(learned.length + Number(done > 0 && learned.length > 0) + left.length + Number(rest > 0) + 1 <= 8);
  }
});
