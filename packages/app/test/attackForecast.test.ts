import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegimentKind } from '@imp/rules/content';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { attackersOf, attackForecast } from '../src/attackForecast.ts';
import { fighting } from '../src/battleSheet.ts';
import { attack } from '../src/forceOrders.ts';
import { begin, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

/** За Испанию; столица Альбы рядом, в ней форт уровня 1. Свои полки — вместо стартовых, в столице Испании; у Альбы полки убраны, если `bare`. */
function scene(kinds: readonly RegimentKind[], bare = true): { party: Party; to: number; names: string[] } {
  const party = begin(findWorld(1), 'spain');
  const { game } = party;
  const politics = game.state.modules[POLITICS] as PoliticsState;
  const army = game.state.modules[ARMY] as ArmyState;
  const home = game.board.cells[politics.capitals.spain!]!.province;
  const to = game.board.cells[politics.capitals.alba!]!.province;
  const ours: Regiment[] = kinds.map((kind, i) => ({ id: `spain-${kind}-${90 + i}`, owner: 'spain', kind, province: home, losses: 0, points: 0 }));
  const regiments = [...army.regiments.filter((r) => r.owner !== 'spain' && !(bare && r.province === to)), ...ours];
  const civ = game.state.modules[CIVILIANS] as CiviliansState;
  const town = game.board.provinces.get(to)!.town!;
  const modules = { ...game.state.modules, [ARMY]: { ...army, regiments }, [CIVILIANS]: { ...civ, forts: { ...civ.forts, [town]: 1 } } };
  return { party: { ...party, game: { ...game, state: { ...game.state, modules } } }, to, names: ours.map((r) => r.id) };
}

test('Ч3, Ч17: расчёт атаки — все посланные в область полки одна армия; итог — шанс по многим боям', () => {
  const { party, to, names } = scene(['culverin', 'culverin']); // без заслона пушка форта разбивает их на подходе (Ч49)
  const draft = [attack('spain', [names[0]!], to), attack('spain', [names[1]!], to)];
  assert.deepEqual(attackersOf(draft, 'spain', to), names);
  const plan = attackForecast({ ...party, draft }, to)!;
  assert.equal(plan.view.attacker.troops.length, 2);
  assert.deepEqual(plan.view.fort, { from: 1, to: 1 });
  assert.deepEqual([plan.won, plan.chance, plan.say, plan.mood, plan.leaves], [false, 0, 'Враг сильнее: отойдут без боя', 'bad', true]);
  assert.equal(plan.why, 'пушкам нужен заслон: форт разобьёт их на подходе');
  // Пикинёр с кулевриной: бой на грани — шанс по многим боям.
  const edge = scene(['pikemen', 'culverin']);
  const close = attackForecast(edge.party, edge.to, edge.names)!;
  assert.deepEqual([close.chance, close.say, close.why], [12, 'Скорее не возьмёте', null]);
});

test('Ч22: намного сильнейшего врага полки не атакуют: на листе они отходят без потерь', () => {
  const { party, to, names } = scene(['bowmen'], false);
  const plan = attackForecast(party, to, names)!;
  assert.deepEqual([plan.leaves, plan.view.rounds, plan.view.verdict], [true, 0, 'Враг сильнее: отойдут без боя']);
  assert.deepEqual(plan.view.attacker.troops.map((t) => [t.before, t.after, t.fate]), [[100, 100, 'fled']]);
});

test('Ч9: без пушек стену не взять — ни коннице, ни пехоте; стрелкам — только большим числом; Г28: 2 конные артиллерии и каливермен берут пустой форт', () => {
  const why = (...kinds: RegimentKind[]) => (({ party, to, names }) => attackForecast(party, to, names)!)(scene(kinds));
  assert.deepEqual([why('knights', 'knights', 'knights').why, why('pikemen', 'pikemen', 'pikemen').won], ['без пушек стену не взять: на неё не лезут', false]);
  assert.equal(why('pikemen', 'arquebusiers', 'arquebusiers').why, 'без пушек стену не взять: стрелков нужно очень много');
  const guns = scene(['horseArtillery', 'horseArtillery', 'calivermen']);
  const plan = attackForecast(guns.party, guns.to, guns.names)!;
  assert.ok(plan.won && plan.chance! > 50);
  assert.deepEqual([plan.view.fort, plan.view.fell], [{ from: 1, to: 0 }, 'guns']);
});

test('Расчёт атаки показывает гарнизон области', () => {
  const { party, to, names } = scene(['bowmen'], false);
  const plan = attackForecast(party, to, names)!;
  assert.ok(plan.view.defender.troops.length > 0);
  assert.equal(plan.view.defender.who, 'alba');
});

test('Ч17: чем больше войска, тем выше шанс; бой на грани — не «возьмёте»; расчёт не прыгает', () => {
  const chance = (n: number): number => {
    const { party, to, names } = scene([...Array.from({ length: n }, () => 'pikemen' as const), 'culverin']);
    const plan = attackForecast(party, to, names)!;
    assert.deepEqual(attackForecast(party, to, names), plan);
    assert.equal(plan.view.verdict, plan.leaves ? plan.say : `${plan.say} · ${plan.chance}%`);
    assert.equal(plan.view.attacker.won, plan.chance! >= 50); // лист не спорит с шансом
    return plan.chance!;
  };
  const row = [0, 1, 2, 3, 5].map(chance);
  assert.deepEqual(row, [...row].sort((a, b) => a - b));
  assert.ok(row[0]! < 5 && row.at(-1)! >= 95 && row.some((c) => c >= 5 && c < 95), row.join());
});

test('Й5: город племени не открыт — гарнизона не видно, и победу расчёт не обещает', () => {
  const party = begin(findWorld(1), 'spain');
  const politics = party.game.state.modules[POLITICS] as PoliticsState;
  const tribe = Number(Object.keys(politics.owners).find((p) => politics.owners[Number(p)] === 'aztec'));
  const ours = (party.game.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === 'spain').map((r) => r.id);
  const plan = attackForecast(party, tribe, ours)!;
  assert.deepEqual([plan.chance, plan.say, plan.mood, plan.view.verdict], [null, 'Гарнизон не виден', 'even', 'Гарнизон не виден']);
  assert.ok(plan.view.after.some((line) => line.startsWith('Высадка с моря'))); // Ч45: за море — только высадкой, лист это говорит
});

test('Ч47: послано больше десяти — в бою десять, лист называет запас, и шанс от лишних не растёт', () => {
  const plan = (n: number) => {
    const { party, to, names } = scene([...Array.from({ length: n - 3 }, () => 'pikemen' as const), 'culverin', 'culverin', 'culverin'], false); // без пушек к стене не идут (Ч9)
    return attackForecast(party, to, names)!;
  };
  const [ten, many] = [plan(10), plan(14)];
  assert.equal(many.view.attacker.troops.filter((t) => t.fate === 'spare').length, 4);
  assert.deepEqual([many.chance, many.view.attacker.might.before], [ten.chance, ten.view.attacker.might.before]);
  assert.ok(many.view.after.some((line) => line.endsWith('в запасе 4 полка — в одном бою бьются не больше 10')), many.view.after.join());
  assert.ok(!ten.view.after.some((line) => line.includes('запас')));
  assert.deepEqual([fighting(many.view.attacker.troops), fighting(ten.view.attacker.troops)], ['10 из 14', '10']);
});
