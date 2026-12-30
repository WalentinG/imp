// «Бой 2» у бота: свод «Соперники», Ъ81–Ъ85. Карта суши: у первой державы области 1–3 (столица 3), у второй 4–6; область 2 граничит с 6 (холмы), 5 — горы, 4 — открытая.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { REGIMENTS } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import { garrison } from '../src/bot/garrison.ts';
import { regiment } from '../src/bot/muster.ts';
import { wanted } from '../src/bot/roster.ts';
import { reinforce, strikes } from '../src/bot/strikes.ts';
import { lineups } from '../src/bot/tactics.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withStock } from './state.ts';

const US = 'england';
const FOE = 'france';
const border = MAPS.border(1);
/** Та же карта без фортов: бой в поле. */
const field = patch(border, 'civilians', { forts: {} });
const war = (game: Game): Game => patch(game, 'diplomacy', { wars: [[FOE, US]] });
const armOf = (id: string, army: readonly Regiment[]): string => REGIMENTS[army.find((r) => r.id === id)!.kind].arm;
/** Кто идёт в атаку на область: удар и подкрепление к нему. */
function sent(game: Game, army: readonly Regiment[], to: number): string[] {
  const orders: Order[] = reinforce(game, US, strikes(game, US, [FOE], army), army, Infinity);
  return orders.filter((o) => o.order === 'attack' && o.to === to).flatMap((o) => o.regiments as string[]);
}

test('Ъ81: нанимают расчётом — на вражескую конницу пики, на пики огонь; конница на стену не нужна; берут самого нужного, на кого хватает склада', () => {
  const guns = troops(US, 2, 2, 'culverin');
  assert.ok(['pikemen', 'arquebusiers'].includes(wanted(war(withArmy(field, guns, troops(FOE, 6, 6, 'knights'))), US)[0]!), 'орудиям нужен заслон от конницы');
  const pikes = troops(US, 2, 2, 'pikemen');
  assert.ok(['culverin', 'arquebusiers'].includes(wanted(war(withArmy(field, pikes, troops(FOE, 6, 6, 'pikemen'))), US)[0]!), 'пики расстреливают');
  // Сосед за стеной: первой нужна пушка — без неё стену не взять (Ч9); конница — в хвосте.
  const walled = wanted(border, US);
  assert.equal(walled[0], 'culverin');
  assert.deepEqual(walled.slice(-2).sort(), ['knights', 'squires']);
  // Берут самого нужного из тех, на кого хватает склада.
  const shot = war(withArmy(field, pikes, troops(FOE, 6, 6, 'arquebusiers')));
  const { workers } = shot.state.modules.industry as { workers: Record<string, { peasant: object }> };
  const game = patch(shot, 'industry', { workers: { ...workers, [US]: { ...workers[US], peasant: { ...workers[US]!.peasant, total: 6 } } } });
  const stock = { grain: 200, cloth: 1, lumber: 1, bronze: 0, castIron: 1, horses: 0 };
  const order = wanted(game, US);
  assert.ok(order.indexOf('culverin') < order.indexOf('bowmen') && order.indexOf('bowmen') < order.indexOf('pikemen'), order.join());
  assert.equal(regiment(withStock(game, US, stock), US), 'bowmen', 'на кулеврину нет бронзы');
  assert.equal(regiment(withStock(game, US, { ...stock, bronze: 2 }), US), 'culverin');
});

test('Ъ82: форт берут пехотой и пушками, без пушек на стену не идут; лёгкие пушки раньше тяжёлых', () => {
  const knights = troops(US, 2, 5, 'knights');
  assert.deepEqual(sent(war(withArmy(border, knights)), knights, 6), [], 'одна конница');
  // С пикинёрами — тоже нет: штурма нет (Ч9).
  const blunt = [...knights, ...troops(US, 2, 4, 'pikemen')];
  assert.deepEqual(sent(war(withArmy(border, blunt, troops(FOE, 6, 2, 'pikemen'))), blunt, 6), [], 'без пушек');
  // Те же рыцари стоят первыми, но к стене идут пехота и кулеврины.
  const army = [...blunt, ...troops(US, 2, 2, 'culverin')];
  const first = strikes(war(withArmy(border, army, troops(FOE, 6, 2, 'pikemen'))), US, [FOE], army).find((o) => o.order === 'attack')!;
  assert.deepEqual((first.regiments as string[]).map((id) => armOf(id, army)), ['lineInfantry', 'lineInfantry', 'lineInfantry', 'lineInfantry', 'heavyArtillery', 'heavyArtillery']);
  const mixed = [...troops(US, 2, 1, 'knights'), ...troops(US, 2, 2, 'royalArtillery'), ...troops(US, 2, 2, 'horseArtillery'), ...troops(US, 2, 2, 'halberdiers')];
  const [, foot, breach] = lineups(mixed).map((line) => line.map((r) => REGIMENTS[r.kind].arm));
  assert.deepEqual(foot, ['lineInfantry', 'lineInfantry', 'lightArtillery', 'lightArtillery', 'heavyArtillery', 'heavyArtillery', 'lanceCavalry']);
  assert.deepEqual(breach, ['lightArtillery', 'lineInfantry', 'lightArtillery', 'lineInfantry', 'heavyArtillery', 'heavyArtillery', 'lanceCavalry']);
});

test('Ъ83: конницу не ведут в горы и на пики, в открытое поле на стрелков — ведут', () => {
  // Область 6 своя: из неё видны 5 (горы) и 4 (открытая).
  const { owners } = field.state.modules.politics as { owners: Record<number, string> };
  const land = war(patch(field, 'politics', { owners: { ...owners, 6: US } }));
  const army = [...troops(US, 6, 3, 'knights'), ...troops(US, 6, 6, 'pikemen')];
  const arms = (to: number, foes: Regiment[]): string[] => sent(withArmy(land, army, foes), army, to).map((id) => armOf(id, army));
  assert.ok(arms(4, troops(FOE, 4, 2, 'arquebusiers')).includes('lanceCavalry'), 'поле, стрелки');
  assert.deepEqual([...new Set(arms(5, troops(FOE, 5, 1, 'arquebusiers')))], ['lineInfantry'], 'горы');
  assert.deepEqual([...new Set(arms(4, troops(FOE, 4, 2, 'pikemen')))], ['lineInfantry'], 'пики');
});

test('Ъ84: в гарнизоне орудия стоят за пехотой, тяжёлая артиллерия встаёт в оборону первой', () => {
  // Свои кулеврины уже в области 2, на них идёт конница: к ним встаёт пехота, а не третье орудие.
  const own = [...troops(US, 2, 3, 'culverin'), ...troops(US, 3, 3, 'pikemen')];
  const posts = (game: Game, army: Regiment[]): string[] => [...garrison(game, US, [FOE], army, [2]).values()].flat().map((r) => r.kind);
  const held = posts(war(withArmy(field, own, troops(FOE, 6, 4, 'knights'))), own);
  assert.ok(held.includes('culverin') && held.includes('pikemen'), held.join());
  // Тяжёлая в обороне стреляет каждый раунд (Ч15): она в гарнизоне, лёгкая свободна для удара.
  const guns = [...troops(US, 3, 2, 'horseArtillery'), ...troops(US, 3, 2, 'royalArtillery'), ...troops(US, 3, 3, 'halberdiers')];
  const kept = posts(war(withArmy(field, guns, troops(FOE, 6, 5, 'halberdiers'))), guns);
  assert.ok(kept.includes('royalArtillery') && !kept.includes('horseArtillery'), kept.join());
});

test('Ъ85: в один бой бот шлёт не больше предела (Ч47), и в гарнизон ставит не больше', () => {
  const army = [...troops(US, 2, 11, 'pikemen'), ...troops(US, 2, 3, 'culverin')]; // без пушек к стене не идут (Ч9)
  const went = sent(war(withArmy(border, army, troops(FOE, 6, 4, 'pikemen'))), army, 6);
  assert.ok(went.length > 0 && went.length <= 10, String(went.length));
  const home = troops(US, 3, 14, 'pikemen');
  const game = war(withArmy(border, home, troops(FOE, 6, 14, 'knights')));
  for (const post of garrison(game, US, [FOE], home, [3, 2]).values()) assert.ok(post.length <= 10);
});
