// Война за колонию, падение и присоединение хозяина: правила Й43–Й45 свода «Новый Свет».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, resolveTurn, saveGame, type Game, type Order } from '../src/index.ts';
import { joining } from '../src/modules/army/tribes.ts';
import { playing, provincesHeld } from '../src/modules/politics/api.ts';
import { mission, shipOf, why } from './fleets.ts';
import { hit } from './front.ts';
import { arm, at, civ, patch, pol, stocked, studying } from './helpers.ts';
import { dip, foe, said, step, ties, to, warring } from './lands.ts';
import { ashore, names, troops } from './raiders.ts';
import { charted, stand, tribes } from './tribes.ts';

const [P, S] = ['portugal', 'spain'];
const RICH = { grain: 500, money: 20_000 };
/** Ацтеки — колония Португалии с самого начала: отношений и представительств с ними нет, полки — хозяина. */
function colony(host = P): Game {
  const game = charted(stocked(tribes({ trade: { minors: [{ id: 'aztec' }] } }), { [P]: RICH, [S]: RICH }));
  const owned = patch(game, 'politics', { ...pol(game), colonies: { aztec: host } });
  const guards = arm(game).filter((r) => r.owner === 'aztec');
  const joined = joining(guards, 6); // Й41
  const ours = patch(owned, 'army', { regiments: [...arm(game).filter((r) => !guards.includes(r)), ...joined.map((r) => ({ ...r, owner: host }))] });
  return ties(ours, { relations: { [P]: { alba: 40, tupi: 40 }, [S]: { alba: 40, tupi: 40 } } });
}
/** Восемь рыцарей Испании дома, её каракки у берегов областей. */
const invasion = (provinces: number | number[], game = colony(), kind = 'landing'): Game => troops(ashore(game, provinces, kind, S), [S, 'knights', 3, 8]);
const assault = (province: number, n = 8): Order => hit(province, ...names('knights', n, S));
const lots = (game: Game, ...list: [x: number, y: number, power: string][]): Game => patch(game, 'civilians', { ...civ(game), lots: Object.fromEntries(list.map(([x, y, p]) => [at(game, x, y), p])) });

test('Й43: атаковать колонию можно, только воюя с хозяином; захваченная область — земля захватчика', () => {
  const start = invasion(7, lots(colony(), [1, 1, P]), 'anchor');
  const land = mission(names('carrack', 4, S), 'landing', { to: 7 }, S);
  assert.deepEqual([why(start, land), why(invasion(7), assault(7, 4))], Array(2).fill('войны с portugal нет'));
  assert.equal(why(start, foe('aztec', 'war', S)), 'с племенем войны не объявляют');
  assert.equal(shipOf(step(invasion(7)).game, 'spain-carrack-1')!.mission!.kind, 'anchor');
  const war = warring(start, [S, P]);
  assert.equal(why(war, land), 'принят');
  const { game, events } = step(step(war, [land]).game, [assault(7, 8)]);
  const [fight] = said(events, 'army/battle');
  assert.deepEqual([fight.attacker, fight.defender, fight.won, fight.landing], [S, P, true, true]); // Ч45: вся армия — с моря
  assert.deepEqual([pol(game).owners[7], pol(game).owners[6], pol(game).colonies, civ(game).lots], [S, 'aztec', { aztec: P }, {}]);
  // Штраф — только у племён (Й19); слова держава не нарушала (Й18).
  assert.deepEqual([dip(game).relations[S], said(events, 'diplomacy/breach')], [{ alba: 40, tupi: 35 }, []]);
  // Хозяин свою колонию не атакует, а с третьей областью воюет как раньше.
  assert.equal(why(troops(colony(), [P, 'knights', 7, 1]), hit(6, 'portugal-knights-1')), 'область своя');
});

test('Й43: столица колонии взята — колонии нет: прочие области ничьи, полки хозяина в них гибнут, и бежавшие туда из столицы (Ч19)', () => {
  const { game, events } = step(warring(invasion(6), [S, P]), [assault(6)]);
  assert.deepEqual(said(events, 'politics/fallen'), [{ country: 'aztec', power: S, provinces: [7] }]);
  assert.deepEqual([pol(game).owners[6], pol(game).owners[7], pol(game).colonies, said(events, 'politics/freed')], [S, undefined, {}, []]);
  assert.deepEqual(said(events, 'army/died').filter((d) => d.reason === 'некуда вернуться').map((d) => d.power), [P, P, P, P, P, P]);
  assert.deepEqual([arm(game).filter((r) => r.owner === P), playing(game.board, game.state.settings, pol(game))], [[], [P, S]]);
  assert.equal('aztec' in dip(game).relations[P]!, false);
});

test('Й44: хозяин пал — колония снова племя, отношения со всеми 0, его покупки и отряды пропали', () => {
  const held = stand(lots(colony(), [2, 4, P]), { 'portugal-explorer-1': [4, 4] });
  const bare = patch(invasion(1, held), 'civilians', { ...civ(held), forts: {} });
  const { game, events } = step(warring(bare, [S, P]), [assault(1)]);
  assert.deepEqual(said(events, 'politics/freed'), [{ tribe: 'aztec' }]);
  assert.deepEqual([pol(game).colonies, pol(game).owners[6], pol(game).owners[7], civ(game).lots], [{}, 'aztec', 'aztec', {}]);
  assert.deepEqual(dip(game).relations, { [P]: {}, [S]: { alba: 35, tupi: 35, aztec: 0 } });
  assert.deepEqual([arm(game).filter((r) => r.owner === P), civ(game).units.filter((u) => u.power === P)], [[], []]);
  // Дела с племенем начинаются заново, и нападают на него снова без войны.
  assert.equal(why(game, to('aztec', 'consulate', S)), 'принят');
  assert.equal(why(game, mission(names('carrack', 4, S), 'landing', { to: 6 }, S)), 'берег не у этой зоны');
  assert.equal(saveGame(loadGame(saveGame(game))), saveGame(game));
});

test('Й12: форт колонии остаётся, пока есть хозяин; у свободного племени его нет', () => {
  const walled = (game: Game): Game => patch(game, 'civilians', { ...civ(game), forts: { ...civ(game).forts, [at(game, 4, 4)]: 1 } });
  const fort = (game: Game): number | undefined => civ(game).forts[at(game, 4, 4)];
  assert.equal(fort(step(walled(colony())).game), 1);
  assert.equal(fort(step(walled(tribes())).game), undefined, 'форт из партии, начатой до правила');
  const bare = invasion(1, walled(colony()));
  const open = patch(bare, 'civilians', { ...civ(bare), forts: { [at(bare, 4, 4)]: 1 } });
  const { game, events } = step(warring(open, [S, P]), [assault(1)]);
  assert.deepEqual([said(events, 'politics/freed'), fort(game)], [[{ tribe: 'aztec' }], undefined]);
});

test('Й55: взятая столица племени — улучшенный город, прочие его города — обычные', () => {
  const { game } = step(warring(invasion(6), [S, P]), [assault(6)]);
  assert.deepEqual([pol(game).owners[6], civ(game).towns], [S, [at(game, 4, 4)]]);
  const other = step(warring(invasion(7), [S, P]), [assault(7)]).game;
  assert.deepEqual([pol(other).owners[7], civ(other).towns], [S, []]);
});

test('Й58: взятый в Новом Свете город у воды — сразу порт; в глубине земли порта нет', () => {
  const game = colony();
  const [coast, inland] = [at(game, 4, 4), at(game, 2, 2)];
  // У столицы племени порт есть с начала партии (Й12) — убираем, чтобы видеть, кто его поставил.
  const bare = patch(game, 'civilians', { ...civ(game), ports: civ(game).ports.filter((c) => c !== coast) });
  const ports = (province: number): number[] => {
    const { game: after } = step(warring(invasion(province, bare), [S, P]), [assault(province)]);
    assert.equal(pol(after).owners[province], S);
    return civ(after).ports.filter((c) => c === coast || c === inland);
  };
  assert.deepEqual([ports(6), ports(7)], [[coast], []]);
});

/** Испания безнадёжна: одна область и колония против трёх областей и двадцати полков. */
function hopeless(): Game {
  const game = studying(troops(colony(S), [P, 'knights', 1, 20]), { known: ['diplomaticExpertise', 'empireBuilding'] });
  return lots(patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 4: P } }), [2, 4, S], [14, 8, S], [1, 1, P]);
}
const UNION: Order[] = [{ power: P, order: 'absorb', to: S }, { power: S, order: 'yield', to: P }];

test('Й44: у освобождённого племени снова гарнизон Й15 — в каждой области, какая у него осталась', () => {
  const bare = (owners: object): Game => {
    const game = invasion(1);
    return warring(patch(patch(game, 'civilians', { ...civ(game), forts: {} }), 'politics', { ...pol(game), owners: { ...pol(game).owners, ...owners } }), [S, P]);
  };
  const garrison = (game: Game): [number, string][] => arm(game).filter((r) => r.owner === 'aztec').map((r) => [r.province, r.kind]);
  const posts = garrison(tribes());
  const capital = posts.filter(([province]) => province === 6);
  const { game } = step(bare({}), [assault(1)]);
  assert.deepEqual(garrison(game), posts);
  assert.deepEqual(garrison(step(bare({ 7: S }), [assault(1)]).game), capital);
  // Один раз: дальше гарнизон сам не растёт.
  assert.deepEqual(garrison(step(game).game), garrison(game));
});

test('Й44: хозяин присоединился — его колонии и покупки у новой державы', () => {
  const { game, events } = step(hopeless(), UNION);
  assert.deepEqual([pol(game).colonies, said(events, 'politics/colonized'), said(events, 'politics/freed')], [{ aztec: P }, [{ power: P, tribe: 'aztec' }], []]);
  // И в колонии, и в малой стране; чужая покупка в новой колонии теперь своя.
  assert.deepEqual(civ(game).lots, Object.fromEntries([[1, 1], [2, 4], [14, 8]].map(([x, y]) => [at(game, x!, y!), P])));
  assert.deepEqual([said(events, 'civilians/lotLost'), arm(game).every((r) => r.owner !== S)], [[], true]);
});

test('Й45: колонии в победу не идут, и мера безнадёжности Ы30 их областей не считает', () => {
  const game = hopeless();
  assert.deepEqual([P, S].map((p) => provincesHeld(game.state.settings, pol(game), p)), [3, 1]);
  assert.deepEqual(UNION.map((order) => why(game, order)), ['принят', 'принят']);
  // Считались бы области колонии зовущего — хватило бы и двух своих.
  const small = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 4: S, 2: 'alba' }, colonies: { aztec: P, tupi: P } });
  assert.equal(why(small, UNION[0]!), 'положение не безнадёжное');
  assert.deepEqual(said(resolveTurn(colony(), []).events, 'politics/won'), []);
});
