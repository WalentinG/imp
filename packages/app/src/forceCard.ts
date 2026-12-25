// Строки карточки клетки о своих полках и кораблях: кого послать и отмена. Куда — касанием карты (`tapActions.ts`).
import type { Game, Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { attackForecast } from './attackForecast.ts';
import { battleSheet } from './battleSheet.ts';
import { brass, button, el } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { dropForce, forceOrderOf, forcesAt, type Key } from './forceOrders.ts';
import { figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { regimentHealth, shipHealth } from './forceHealth.ts';
import { forceTile, hpBar, regimentDetail, shipDetail, type DetailActions, type TileFace } from './forceTiles.ts';
import { orderText } from './orderWords.ts';
import type { Party } from './party.ts';
import { provinceName } from './places.ts';
import { word } from './words.ts';

export interface ForceActions {
  draft(next: Draft): void;
  /** Разбудить спящего: он снова ждёт приказа. */
  wake(name: string): void;
  /** Уложить спать: не ждать приказа, пока не разбудят. */
  sleep(name: string): void;
  /** Коснулись плитки: полки или корабли клетки выбраны, касание карты — приказ им. */
  choose(key: Key): void;
  /** «Нанять ›»: полков или кораблей нет — в «Найм». */
  hire(key: Key): void;
  say(text: string): void;
  redraw(): void;
}

/** Щ42: что карточка корабля говорит о высадке. */
export const LANDING_NOTE = 'Высадка идёт три хода: выйти в море, встать на задание «высадка», атаковать.';

const medals = (n: number): string => (n ? `, медалей ${n}` : '');
const regimentLabel = (r: Regiment): string => `${word('regiment', r.kind)}${isBroken(r) ? ', разбит' : `, сила ${regimentHealth(r).strength}%`}${medals(regimentHealth(r).medals)}`;
const shipLabel = (s: Ship): string => `${word('ship', s.kind)}, корпус ${shipHealth(s).strength}%${medals(shipHealth(s).medals)}`;
const duty = (seen: Game, s: Ship): string => (s.mission ? `${word('task', s.mission.kind)}${s.mission.to ? ` у области ${provinceName(seen, s.owner, s.mission.to)}` : ''}${s.mission.courage === 'normal' ? '' : `, ${word('courage', s.mission.courage)}`}` : 'в порту столицы');

/** Что показать: выбраны ли войска клетки и чьи; город — с пустыми разделами и «Нанять ›». */
export interface RowsView {
  readonly armed: boolean;
  readonly key: Key;
  /** Панель выбранных войск: вместо плиток — строка на вид, «сколько пойдёт» стрелками. */
  readonly kinds?: boolean;
  /** Свой город: раздел «Войско» виден и пустым; `port` — и «В порту». */
  readonly town?: { readonly port: boolean };
}

export interface ForceCard {
  rows(party: Party, x: number, y: number, view: RowsView): HTMLElement[];
  /** Кто из названных отмечен: им и приказ, и «Пусть стоят». */
  marked(party: Party, names: readonly string[]): string[];
  /** Отметить или снять одного: в книге войск. */
  toggle(name: string): void;
  /** Отметить названных снова. */
  mark(names: readonly string[]): void;
}

export function forceCard(actions: ForceActions): ForceCard {
  /** С кого игрок снял отметку: по умолчанию отмечены все свободные, кроме спящих. С новым ходом отметки сбрасываются. */
  const off = new Set<string>();
  /** Чья карточка открыта под плитками. */
  let focus: string | null = null;
  let turn: Party['game'] | null = null;

  /** Совсем без отмеченных не бывает: после раздела оставшиеся снова отмечены все — свободные, а если свободных нет, то и спящие. */
  function marked(party: Party, names: readonly string[]): string[] {
    if (party.game !== turn) (off.clear(), (focus = null));
    turn = party.game;
    const going = names.filter((name) => !off.has(name) && !party.asleep.includes(name));
    if (going.length || !names.length) return going;
    const free = names.filter((name) => !party.asleep.includes(name));
    if (!free.length) {
      const picked = names.filter((name) => !off.has(name));
      if (picked.length) return picked;
    }
    const back = free.length ? free : [...names];
    back.forEach((name) => off.delete(name));
    return back;
  }

  function rows(party: Party, x: number, y: number, view: RowsView): HTMLElement[] {
    const seen = seenOf(party);
    const { me, draft } = party;
    const cell = cellAt(seen.board, x, y);
    if (!cell) return [];
    if (party.game !== turn) marked(party, []);
    const here = forcesAt(seen, me, cell, draft);
    /** Раздел одного рода войск: приказы из черновика с отменой, потом плитки свободных и карточка выбранной. */
    function group<T extends { id: string; kind: string }>(key: Key, title: string, all: readonly T[], face: (item: T) => Omit<TileFace, 'on' | 'focus' | 'asleep' | 'label'>, label: (item: T) => string, detail: (item: T, act: DetailActions) => HTMLElement, show: boolean): HTMLElement[] {
      if (!all.length && !show) return [];
      // Не город: выбран флот — только о флоте, выбраны полки — только о полках.
      if (!view.town && view.key !== key) return [];
      const free = all.filter((item) => !forceOrderOf(draft, key, item.id));
      const dozing = free.filter((item) => party.asleep.includes(item.id)).length;
      const head = el('div', { className: 'fsec' }, el('span', { textContent: title }), el('small', { textContent: `${all.length}${dozing ? ` · ${dozing} спят` : ''}` }));
      if (!all.length) {
        const hire = button(key === 'ships' ? 'Заложить ›' : 'Нанять ›', () => actions.hire(key), 'link');
        return [head, el('div', { className: 'fnone' }, el('span', { textContent: key === 'ships' ? 'Кораблей нет' : 'Полков нет' }), hire)];
      }
      const given = [...new Set(all.map((item) => forceOrderOf(draft, key, item.id)).filter((o): o is Order => !!o))];
      const ordered = given.map((order) => {
        const who = tally(all.filter((item) => (order[key] as string[]).includes(item.id)).map((item) => titled(face(item).name)));
        const act = el('div', { className: 'acts' }, el('b', { textContent: `${who}: ${orderText(seen, order)}` }), brass('undo', 'Отменить приказ', () => actions.draft(dropForce(draft, order))));
        return order.order === 'attack' ? [act, ...forecastRow(party, Number(order.to))] : [act];
      }).flat();
      if (!free.length) return view.kinds ? ordered : [head, ...ordered];
      // Разбитому приказа не дать: его не отметить, и остальным он не мешает.
      const names = free.filter((item) => !face(item).broken).map(({ id }) => id);
      const chosen = view.armed && view.key === key;
      const going = chosen ? marked(party, names) : [];
      const tiles = free.map((item) => {
        const on = going.includes(item.id);
        const stands = party.asleep.includes(item.id);
        // Касание: не выбраны — выбран один этот; выбран и не открыт — открыть; открыт — снять (последнего не снять).
        const tap = (): void => {
          if (!names.includes(item.id)) {
            focus = focus === item.id ? null : item.id;
            return chosen ? actions.redraw() : actions.choose(key);
          }
          if (!chosen) {
            names.forEach((name) => off.add(name));
            off.delete(item.id);
            focus = item.id;
            if (stands) actions.wake(item.id);
            return actions.choose(key);
          }
          if (on && focus === item.id) {
            if (going.length === 1) return;
            off.add(item.id);
            focus = null;
            return actions.redraw();
          }
          off.delete(item.id);
          focus = item.id;
          if (stands) actions.wake(item.id);
          else actions.redraw();
        };
        return forceTile({ ...face(item), on, focus: chosen && focus === item.id, asleep: stands, label: label(item) }, tap);
      });
      const open = chosen ? free.find((item) => item.id === focus && (going.includes(item.id) || !names.includes(item.id))) : undefined;
      const act = (item: T): DetailActions => ({ draft: actions.draft, sleep: () => actions.sleep(item.id), wake: () => actions.wake(item.id), say: actions.say });
      if (view.kinds) return [...ordered, ...kinds(free, going, names, face), ...(open ? [detail(open, act(open))] : [])];
      return [head, ...ordered, el('div', { className: 'ftiles' }, ...tiles), open ? detail(open, act(open)) : null].filter((n): n is HTMLElement => !!n);
    }

    /** Строка на вид, как в оригинале: картинка, имя, средняя сила и ◀ сколько пойдёт ▶ из скольких. Сильные идут первыми. Под именем — кто спит и кто разбит: разбитые в счёт не идут. Касание картинки — карточка сильнейшего. */
    function kinds<T extends { id: string; kind: string }>(free: readonly T[], going: readonly string[], able: readonly string[], face: (item: T) => Pick<TileFace, 'art' | 'name' | 'strength'>): HTMLElement[] {
      return [...new Set(free.map(({ kind }) => kind))].map((kind) => {
        const mine = free.filter((item) => item.kind === kind).sort((a, b) => face(b).strength - face(a).strength);
        const [on, out] = [mine.filter(({ id }) => going.includes(id)), mine.filter(({ id }) => able.includes(id) && !going.includes(id))];
        const { art, name } = face(mine[0]!);
        const fit = mine.filter(({ id }) => able.includes(id));
        const state = kindState(fit.filter(({ id }) => party.asleep.includes(id)).length, mine.length - fit.length);
        const strength = Math.round(mine.reduce((sum, item) => sum + face(item).strength, 0) / mine.length);
        const less = button('◀', () => (off.add(on.at(-1)!.id), actions.redraw()), 'fstep');
        less.disabled = !on.length || going.length === 1;
        less.title = less.ariaLabel = `${titled(name)}: послать на одного меньше`;
        const more = button('▶', () => {
          const { id } = out[0]!;
          off.delete(id);
          // Спит среди бодрых — сперва разбудить; спят все — отметки хватит.
          if (party.asleep.includes(id) && going.some((g) => !party.asleep.includes(g))) actions.wake(id);
          else actions.redraw();
        }, 'fstep');
        more.disabled = !out.length;
        more.title = more.ariaLabel = `${titled(name)}: послать на одного больше`;
        const look = button('', () => ((focus = on.some(({ id }) => id === focus) ? null : on[0]?.id ?? null), actions.redraw()), 'flook');
        look.title = look.ariaLabel = `${titled(name)}, сила ${strength}%: свойства`;
        look.append(art, el('span', {}, el('b', { textContent: titled(name) }), hpBar(strength), state && el('small', { textContent: state })));
        return el('div', { className: on.length ? 'fkind' : 'fkind none' }, look, less, el('b', { className: 'fnum', textContent: String(on.length) }), more, el('small', { textContent: `из ${fit.length}` }));
      });
    }

    const ships = group('ships', view.town ? 'В порту' : 'Корабли', here.ships, (s) => ({ art: figure('ships', s.kind, `ship:${SHIPS[s.kind].class}`), name: word('ship', s.kind), ...shipHealth(s), sub: `огонь ${SHIPS[s.kind].fire} · трюм ${SHIPS[s.kind].holds}` }),
      (s) => `${shipLabel(s)} (${duty(seen, s)})`, (s, act) => shipDetail(seen, me, draft, s, duty(seen, s), party.asleep.includes(s.id), act), !!view.town?.port);
    const regiments = group('regiments', view.town ? 'Войско' : 'Полки', here.regiments, (r) => ({ art: figure('regiments', r.kind, `arm:${REGIMENTS[r.kind].arm}`), name: word('regiment', r.kind), ...regimentHealth(r), broken: isBroken(r), sub: isBroken(r) ? 'разбит' : `сила ${regimentHealth(r).strength}` }),
      regimentLabel, (r, act) => regimentDetail(seen, me, draft, r, party.asleep.includes(r.id), act), !!view.town);
    const landing = here.ships.some((s) => s.mission?.kind === 'landing' || forceOrderOf(draft, 'ships', s.id)?.kind === 'landing');
    return [...ships, ...regiments, ...(landing ? [el('p', { className: 'note', textContent: LANDING_NOTE })] : [])];
  }

  const mark = (names: readonly string[]): void => names.forEach((name) => off.delete(name));
  const toggle = (name: string): void => void (off.has(name) ? off.delete(name) : off.add(name));
  return { rows, marked, toggle, mark };
}

/** Строка под видом войск: «спит 1 · разбит 2»; все бодры и целы — пусто. */
export const kindState = (asleep: number, broken: number): string => [asleep && `${asleep > 1 ? 'спят' : 'спит'} ${asleep}`, broken && `${broken > 1 ? 'разбиты' : 'разбит'} ${broken}`].filter(Boolean).join(' · ');

/** «мушкетёры × 3, пикинёры». */
function tally(labels: readonly string[]): string {
  const count = new Map<string, number>();
  for (const label of labels) count.set(label, (count.get(label) ?? 0) + 1);
  return [...count].map(([label, n]) => (n > 1 ? `${label} × ${n}` : label)).join(', ');
}

/** Ч3, Ч17: под приказом атаки — чем кончится бой, если все посланные туда полки пойдут, а защита останется как сейчас. Касание — лист с обеими сторонами. */
function forecastRow(party: Party, to: number): HTMLElement[] {
  const plan = attackForecast(party, to);
  if (!plan) return [];
  const { view, won, why } = plan;
  const army = view.attacker.troops.length;
  const say = won ? 'Возьмёте' : why ? `Не возьмёте: ${why}` : 'Не возьмёте';
  const open = (): void => {
    const sheet = battleSheet(view, () => sheet.remove(), null, `Расчёт боя: идут все ${army} посланных сюда · по тому, что видно сейчас`);
    document.body.append(sheet);
  };
  const row = button('', open, `forecast ${won ? 'good' : 'bad'}`);
  row.title = row.ariaLabel = `${say}. В бою полков ${army}; защита: ${view.fort.from ? `форт уровня ${view.fort.from}, ` : ''}полков ${view.defender.troops.length}. Расчёт боя`;
  const count = (sign: string, n: number): HTMLElement => el('span', {}, icon(sign), el('b', { textContent: String(n) }));
  row.append(el('b', { textContent: won ? 'Возьмёте' : 'Не возьмёте' }), ...(why ? [el('small', { textContent: why })] : []),
    el('span', { className: 'fc-sides' }, count('arm:lineInfantry', army), el('i', { textContent: 'против' }), view.fort.from > 0 && count('fort', view.fort.from), count('arm:lineInfantry', view.defender.troops.length), el('i', { textContent: '›' })));
  return [row];
}
