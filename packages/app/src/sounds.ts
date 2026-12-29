// Какой звук у правки черновика: новый приказ звучит своей работой, снятый — щелчком. DOM здесь нет; играет `soundPlayer.ts`.
import type { Game, Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import type { Draft } from './draft.ts';
import { endingOf } from './ending.ts';
import type { Party } from './party.ts';
import { ownFinds } from './unknown.ts';

export type Sound =
  | 'chop' | 'pick' | 'hoe' | 'hammer' | 'rail' | 'steps' | 'coins' | 'quill' | 'anvil'
  | 'waves' | 'drum' | 'clash' | 'horn' | 'seal' | 'peace' | 'sleep' | 'wake' | 'cancel'
  | 'fanfare' | 'page' | 'tick' | 'nope' | 'cannon' | 'victory' | 'factory' | 'army' | 'market';

/** Строитель на клетке: лес рубят, руду бьют киркой, поле пашут, у скота ставят изгородь. */
const BY_RESOURCE: Readonly<Record<string, Sound>> = {
  timber: 'chop',
  ore: 'pick', tin: 'pick', diamonds: 'pick',
  grain: 'hoe', sugarCane: 'hoe', tobacco: 'hoe', cotton: 'hoe', spices: 'hoe',
  meat: 'hammer', wool: 'hammer', horses: 'hammer', furs: 'hammer',
};

/** Звук приказа по его имени; `improve` решает клетка. */
const BY_ORDER: Readonly<Record<string, Sound>> = {
  prospect: 'pick', road: 'hoe', rail: 'rail', port: 'hammer', fort: 'hammer', town: 'hammer',
  move: 'steps', buy: 'coins', sleep: 'sleep', wake: 'wake', disband: 'cancel', demob: 'cancel', scrap: 'cancel',
  hire: 'coins', recruit: 'coins', train: 'coins', enlist: 'coins', trade: 'coins', aid: 'coins',
  produce: 'anvil', build: 'hammer', upgrade: 'hammer', refit: 'hammer', research: 'quill',
  consulate: 'seal', embassy: 'seal', join: 'seal', pact: 'seal', ally: 'seal', leave: 'seal',
  peace: 'peace', war: 'horn',
  march: 'drum', attack: 'clash', sail: 'waves', mission: 'waves',
};

function improveSound(seen: Game, order: Order): Sound {
  const land = seen.state.modules[CIVILIANS] as CiviliansState | undefined;
  const unit = land?.units.find((u) => u.id === order.unit);
  const here = unit ? seen.board.cells[unit.cell] : undefined;
  const at = typeof order.x === 'number' && typeof order.y === 'number' ? cellAt(seen.board, order.x, order.y) ?? here : here;
  return BY_RESOURCE[at?.terrain?.resource ?? ''] ?? 'hammer';
}

export const orderSound = (seen: Game, order: Order): Sound => (order.order === 'improve' ? improveSound(seen, order) : BY_ORDER[order.order] ?? 'hammer');

/** Звук перехода от черновика `before` к `after`: последний новый приказ, иначе щелчок, если что-то сняли; без перемен — `null`. */
export function draftSound(seen: Game, before: Draft, after: Draft): Sound | null {
  const was = new Set(before.map((o) => JSON.stringify(o)));
  const added = after.filter((o) => !was.has(JSON.stringify(o)));
  if (added.length) return orderSound(seen, added[added.length - 1]!);
  return after.length < before.length ? 'cancel' : null;
}

/** Звуки конца хода по порядку, с задержкой в секундах: печать под приказами; свой бой — пушки; открытые земли — горн; победа — фанфара. Поражение молчит. */
export function turnSounds(party: Party): [Sound, number][] {
  const mine = (d: Record<string, unknown>, ...keys: string[]): boolean => keys.some((k) => d[k] === party.me);
  const events = party.events.map((e) => [e.type, (e.data ?? {}) as Record<string, unknown>] as const);
  const out: [Sound, number][] = [['seal', 0]];
  let at = 0.7;
  if (events.some(([t, d]) => (t === 'army/battle' && mine(d, 'attacker', 'defender')) || (t === 'navy/battle' && mine(d, 'seeker', 'found')))) out.push(['cannon', (at += 2) - 2]);
  if (events.some(([t, d]) => t === 'civilians/discovered' && mine(d, 'power') && ownFinds(party.game, party.me, d.cells as number[]).length)) out.push(['fanfare', (at += 2.4) - 2.4]);
  const ending = endingOf(party)?.kind;
  if (ending === 'won') out.push(['victory', at]);
  return out;
}
