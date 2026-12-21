// «Книга» столицы: свои полки, корабли и отряды списком (Army, Navy и Civilian Book оригинала) и разделы, что приносят снаружи.
// Вкладки у неё нет: разделы — кнопки в карточке своей столицы; окно «Книга» (`bookSheet.ts`) открывается на разделе, закладки разделов — в нём же.
// Касание — на карту к выбранному; здесь же приказы, которым нет места на карте: улучшить, переделать, спать, распустить.
import type { Game, PowerId } from '@imp/rules';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { armyPage, fleetPage, type Ledger } from './bookLists.ts';
import { unitsPage } from './bookUnits.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { figure } from './economyParts.ts';
import type { ArtGroup } from './economyArt.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';

export interface BookPage {
  readonly name: string;
  /** Имя иконки для `icon()` или 'fig:группа/вид'. */
  readonly sign: string;
  /** Число на закладке, если есть. */
  count?(party: Party): number;
  render(party: Party): HTMLElement;
}
export interface BookActions {
  draft(next: Draft): void;
  /** Перейти на карту и показать клетку. */
  look(x: number, y: number): void;
  /** Записать спящих полков и корабли. */
  sleep(names: readonly string[]): void;
  /** «Нанять ›» в пустом разделе. */
  hire(section: 'Армия' | 'Флот' | 'Отряды'): void;
  /** Выбрать на карте свой отряд этого вида. */
  call(kind: string): void;
}

/** Картинка раздела в медальоне. */
export function picture(sign: string): HTMLElement | null {
  if (!sign.startsWith('fig:')) return icon(sign);
  const [group, kind] = sign.slice(4).split('/') as [ArtGroup, string];
  return figure(group, kind);
}

/** Свой раздел: число в нём и список из `bookLists.ts`. */
interface Own {
  readonly name: string;
  readonly sign: string;
  count(seen: Game, me: PowerId): number;
  list(ledger: Ledger): HTMLElement[];
}

const KEY = 'imp-book';
/** Открытый раздел этой партии помнит браузер, как и в «Хозяйстве». */
function recall({ world, me }: Party, names: readonly string[]): string {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (kept.party === `${world}:${me}` && names.includes(kept.page)) return kept.page;
  } catch { /* записи нет — первый раздел */ }
  return names[0]!;
}
function keep({ world, me }: Party, page: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ party: `${world}:${me}`, page }));
  } catch { /* не записалось — на экране всё равно открыто */ }
}

/** Раздел для кнопки: имя, знак и число, если оно есть. */
export interface BookTab {
  readonly name: string;
  readonly sign: string;
  readonly count?: number;
}
export interface BookScreen {
  readonly root: HTMLElement;
  show(now: Party): void;
  /** Открыть раздел. */
  go(name: string): void;
  /** Разделы с числами для партии. */
  tabs(now: Party): BookTab[];
}

export function bookScreen(first: Party, actions: BookActions, extra: readonly BookPage[] = []): BookScreen {
  let party = first;
  const own: readonly Own[] = [
    { name: 'Армия', sign: 'arm:lineInfantry', count: (s, me) => (s.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === me).length, list: armyPage },
    { name: 'Флот', sign: 'ship:battle', count: (s, me) => (s.state.modules[NAVY] as NavyState).ships.filter((r) => r.owner === me).length, list: fleetPage },
    { name: 'Отряды', sign: 'builder', count: (s, me) => (s.state.modules[CIVILIANS] as CiviliansState).units.filter((u) => u.power === me).length, list: unitsPage },
  ];
  const names = [...own.map((p) => p.name), ...extra.map((p) => p.name)];
  let page = recall(first, names);
  let said = '';
  let asking: string | null = null;
  let turn: Party['game'] | null = null;

  const tabs = el('div', { className: 'etabs' });
  const note = el('p', { className: 'bk-say', role: 'status' });
  const body = el('div', { className: 'ebody bk-body' });
  const root = el('section', { className: 'eco tome' }, tabs, note, body);

  function go(name: string): void {
    [page, said, asking] = [name, '', null];
    keep(party, page);
    show(party);
    body.scrollTop = 0;
  }

  function show(now: Party): void {
    if (now.game !== turn) [said, asking] = ['', null];
    turn = now.game;
    party = now;
    const seen = seenOf(now);
    const tab = (p: Pick<BookPage, 'name' | 'sign'>, count?: number): HTMLElement => {
      const on = p.name === page;
      const b = button('', () => go(p.name), on ? 'on' : '');
      b.append(el('span', { className: 'tpic' }, picture(p.sign)), el('span', { textContent: p.name }), count !== undefined ? el('small', { className: 'bk-count', textContent: String(count) }) : '');
      b.title = b.ariaLabel = count === undefined ? p.name : `${p.name}: ${count}`;
      b.ariaPressed = String(on);
      return b;
    };
    fill(tabs, ...own.map((p) => tab(p, p.count(seen, now.me))), ...extra.map((p) => tab(p, p.count?.(now))));
    const ledger: Ledger = {
      seen, party: now,
      set: (next) => ((said = ''), (asking = null), actions.draft(next)),
      look: actions.look,
      sleep: actions.sleep,
      hire: actions.hire,
      call: actions.call,
      say: (text) => ((said = text), show(party)),
      asking,
      ask: (unit) => ((asking = unit), show(party)),
    };
    note.textContent = said;
    note.hidden = !said;
    const mine = own.find((p) => p.name === page);
    const outside = extra.find((p) => p.name === page);
    fill(body, ...(mine ? mine.list(ledger) : outside ? [outside.render(now)] : []));
    body.dataset.page = page;
    body.classList.toggle('dense', body.querySelectorAll('.bk-tile').length > 24);
  }

  const list = (now: Party): BookTab[] => {
    const seen = seenOf(now);
    return [...own.map((p) => ({ name: p.name, sign: p.sign, count: p.count(seen, now.me) })), ...extra.map((p) => ({ name: p.name, sign: p.sign, count: p.count?.(now) }))];
  };
  return { root, show, go, tabs: list };
}
