// Ъ18 на карте с Новым Светом: полков и областей за закрытой землёй бот не видит (Й5), поэтому безнадёжной державу не считает.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenBy, validate, type Game } from '@imp/rules';
import { newWorld as overseas, type PoliticsState } from '@imp/rules/modules/politics';
import type { CiviliansState } from '@imp/rules/modules/civilians';
import { newWorld } from '../../rules/test/newWorld.ts';
import { bot } from '../src/index.ts';
import { provincesOf } from '../src/bot/parts.ts';
import { patch, troops, withArmy, withScience } from './state.ts';

const US = 'england';
const FOE = 'france';
const base = newWorld(1);
const politics = base.state.modules.politics as PoliticsState;
const far = [...overseas(base.state.settings)].sort((a, b) => a - b).slice(0, 2);
// У Англии все малые страны и Испания, у Франции — своя столица и две области племени за океаном, где стоят её полки.
const old = Object.keys(politics.owners).map(Number).filter((p) => !overseas(base.state.settings).has(p) && politics.owners[p] !== FOE);
const land = { ...politics.owners, ...Object.fromEntries(old.map((p) => [p, US])), ...Object.fromEntries(far.map((p) => [p, FOE])) };
const home = provincesOf(base, FOE)[0]!;
const game = withScience(
  withArmy(patch(base, 'politics', { owners: land }), troops(US, old[0]!, 12, 'musketeers'), troops(FOE, home, 2), troops(FOE, far[0]!, 10)),
  US,
  'empireBuilding',
);
const absorbs = (g: Game): unknown[] => bot(seenBy(g, US), US).filter((o) => o.order === 'absorb').map((o) => o.to);

test('Ъ18: держава с полками в закрытом Новом Свете — не безнадёжная, бот её не зовёт', () => {
  assert.equal(validate(game, { power: US, order: 'absorb', to: FOE }).ok, false, 'правила видят все полки');
  assert.deepEqual(absorbs(game), []);
});

test('Ъ18: открыт весь Новый Свет — бот зовёт по тем же числам, что правила', () => {
  const civ = game.state.modules.civilians as CiviliansState;
  const open = patch(game, 'civilians', { seen: { ...civ.seen, [US]: game.board.cells.map((c) => c.id) } });
  assert.deepEqual(absorbs(open), []);
  const weak = withArmy(open, troops(US, old[0]!, 12, 'musketeers'), troops(FOE, home, 2), troops(FOE, far[0]!, 1));
  assert.deepEqual(absorbs(weak), [FOE]);
  assert.ok(validate(weak, { power: US, order: 'absorb', to: FOE }).ok);
});
