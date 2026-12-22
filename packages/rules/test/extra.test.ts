// Прибавка по державам на старте партии: свод «Соперники», Ъ29–Ъ31.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { START_STOCK } from '../src/content/index.ts';
import { resolveTurn, type Game } from '../src/index.ts';
import type { Fed } from '../src/modules/army/api.ts';
import { arm, duo, nav, sci, shelf } from './helpers.ts';
import { dip } from './lands.ts';
import { tribes } from './tribes.ts';

const [P, S] = ['portugal', 'spain'] as const;
const extra = (module: string, more: unknown, rest: object = {}): Game => duo({ [module]: { ...rest, extra: more } });
const part = (game: Game, module: string): unknown => game.state.modules[module];
const kinds = (list: readonly { owner: string; kind: string }[], owner: string): string[] => list.filter((x) => x.owner === owner).map((x) => x.kind);

test('Ъ29: казна и склад, полки, науки и отношения с малыми странами — сверх общего и только названной державе', () => {
  const rich = extra('stock', { [S]: { money: 1250, grain: 4, coal: 2 } });
  assert.deepEqual([shelf(rich, S).money, shelf(rich, S).grain, shelf(rich, S).coal, shelf(rich, S).lumber], [3750, 12, 2, START_STOCK.lumber]);
  assert.deepEqual(shelf(rich, P), shelf(duo(), P));
  assert.equal(shelf(extra('stock', { [S]: { money: 5 } }, { start: { money: 10 } }), S).money, 15);

  const wise = extra('technology', { [S]: ['ironMining', 'sawMill'] }, { known: ['sawMill'] });
  assert.deepEqual([sci(wise, P).known, sci(wise, S).known], [['sawMill'], ['sawMill', 'ironMining']]);

  const plain = tribes();
  const dear = tribes({ diplomacy: { extra: { [S]: 10 } } });
  assert.deepEqual(dip(dear).relations[P], dip(plain).relations[P]);
  // Племена — не малые страны: с ними отношения по-прежнему с нуля.
  assert.deepEqual(dip(dear).relations[S], { ...dip(plain).relations[S], alba: 10 });
});

test('Ъ30: полки прибавки стоят в столице и едят с первого хода, как все', () => {
  const armed = extra('army', { [S]: ['pikemen', 'pikemen'] });
  assert.deepEqual(arm(armed).map((r) => [r.id, r.province, r.losses]), [['spain-pikemen-1', 3, 0], ['spain-pikemen-2', 3, 0]]);
  const eaten = (game: Game): Fed[] => resolveTurn(game, []).events.filter((e) => e.type === 'army/fed').map((e) => e.data as Fed);
  assert.deepEqual(eaten(duo()), []);
  const [meal, ...others] = eaten(armed);
  assert.deepEqual([others, meal!.power, meal!.hungry, Object.values(meal!.eaten).reduce((a, b) => a + b, 0)], [[], S, 0, 2]);
});

test('Ь37: полки основы — у каждой державы, прибавка — сверх них; без настройки полков нет', () => {
  const both = duo({ army: { start: ['pikemen', 'bowmen'], extra: { [S]: ['pikemen'] } } });
  assert.deepEqual([kinds(arm(both), P), kinds(arm(both), S)], [['pikemen', 'bowmen'], ['pikemen', 'bowmen', 'pikemen']]);
  assert.equal(new Set(arm(both).map((r) => r.id)).size, 5);
  assert.deepEqual(kinds(arm(duo()), P), []);
  assert.throws(() => duo({ army: { start: ['orcs'] } }), /нет полка orcs/);
});

test('Ъ31: корабли — тоже прибавка, сверх общих; без настройки состояние прежнее', () => {
  const fleet = extra('navy', { [S]: ['carrack', 'sloop'] }, { start: ['carrack'] });
  assert.deepEqual([kinds(nav(fleet).ships, P), kinds(nav(fleet).ships, S)], [['carrack'], ['carrack', 'carrack', 'sloop']]);
  assert.equal(new Set(nav(fleet).ships.map((s) => s.id)).size, 4);
  for (const module of ['stock', 'technology', 'navy', 'army', 'diplomacy']) assert.equal(JSON.stringify(part(extra(module, {}), module)), JSON.stringify(part(duo(), module)), module);
});

test('Ъ31: чужое имя, неизвестный товар, полк, корабль или наука — ошибка', () => {
  for (const module of ['stock', 'technology', 'navy', 'army', 'diplomacy']) assert.throws(() => extra(module, { atlantis: [] }), new RegExp(`^Error: ${module}: прибавка для atlantis`));
  assert.throws(() => extra('stock', { [S]: { money: -1 } }), /прибавка spain/);
  assert.throws(() => extra('technology', { [S]: ['magic'] }), /нет науки magic/);
  assert.throws(() => extra('navy', { [S]: ['raft'] }), /нет корабля raft/);
  assert.throws(() => extra('army', { [S]: ['orcs'] }), /нет полка orcs/);
  assert.throws(() => extra('diplomacy', { [S]: 0.5 }), /прибавка spain/);
});

test('Ъ31: слов «человек», «бот» и «сложность» в коде правил нет', () => {
  const src = new URL('../src/', import.meta.url);
  const code = (name: string): string => readFileSync(new URL(name, src), 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*/g, '');
  const bad = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && /human|\bbots?\b|difficult|человек|бот\b|сложност/i.test(code(f)));
  assert.deepEqual(bad, []);
});
