// Лист отчёта о бое поверх итога хода или карты: сверху — что случилось для игрока, ниже нападавший слева и защитник справа
// с мощью до и после; полк — строкой: фигура, имя, огонь/удар/броня, сила до и после полоской, судьба; внизу — чем кончилось.
import { FLAGS } from './countryParts.ts';
import { el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { fellWords, roundsWord, type BattleView, type Fate, type Side, type Troop } from './battleView.ts';
import { word } from './words.ts';

const flagOf = (who: string | null): HTMLElement | null =>
  who && (FLAGS as readonly string[]).includes(who) ? el('img', { className: 'flag', src: `art/flags/${who}.svg`, alt: '' }) : icon(who ? 'Страны' : 'terrain:b');

/** Судьба полка: короткое слово и знак. */
const FATE: Readonly<Record<Fate, readonly [string, string]>> = { dead: ['погиб', '†'], entered: ['вошёл', '⚑'], fled: ['отступил', '↩'], held: ['устоял', '⛨'], spare: ['в запасе', '…'] };

/** Сила полоской: была — светлым, стала — цветом; 0 — разбит. */
function bar(before: number, after: number): HTMLElement {
  const node = el('span', { className: 'toll' }, el('i', { className: 'was' }), el('i', { className: 'now' }));
  node.style.setProperty('--was', `${before}%`);
  node.style.setProperty('--now', `${after}%`);
  return node;
}

const stat = (sign: string, n: number, name: string): HTMLElement => el('span', { className: 'st', title: name }, el('i', { textContent: sign }), String(n));

function troop(t: Troop): HTMLElement {
  const name = titled(word('regiment', t.kind));
  const [said, sign] = FATE[t.fate];
  const say = `${name}: сила ${t.before}% → ${t.after}%, ${said}${t.medal ? `, медаль (${t.medal})` : ''}`;
  return el('div', { className: `troop f-${t.fate}`, title: say, ariaLabel: say },
    figure('regiments', t.kind),
    el('span', { className: 'tname' }, el('b', { textContent: name }), el('span', { className: 'stats' }, stat('✦', t.fire, 'огонь'), stat('⚔', t.melee, 'удар'), stat('⛨', t.armor, 'броня'))),
    el('span', { className: 'tforce' }, bar(t.before, t.after), el('small', { textContent: `${t.before} → ${t.after}%` })),
    el('span', { className: 'tfate' }, el('i', { textContent: sign }), said, t.medal ? el('em', { title: 'медаль', textContent: '★' }) : null));
}

/** Ч47: сколько полков бьётся: «10», а с запасом — «10 из 14». */
export const fighting = (troops: readonly Pick<Troop, 'fate'>[]): string => {
  const n = troops.filter((t) => t.fate !== 'spare').length;
  return n < troops.length ? `${n} из ${troops.length}` : String(n);
};

function side(s: Side, role: string, fort: BattleView['fort'] | null, fell: BattleView['fell'] = 'guns'): HTMLElement {
  const walls = fort && fort.from > 0
    ? el('div', { className: `troop walls${fort.to < fort.from ? ' hurt' : ''}` }, icon('fort'),
      el('span', { className: 'tname' }, el('b', { textContent: 'Форт' }), el('span', { className: 'stats' }, `уровень ${fort.from}`)),
      el('span', { className: 'tforce' }, el('small', { textContent: fort.to < fort.from ? `${fort.from} → ${fort.to}` : 'цел' })),
      el('span', { className: 'tfate' }, fort.to < fort.from ? fellWords(fell)[1] : 'пушки бьют'))
    : null;
  const lost = s.might.before > 0 ? Math.round(((s.might.before - s.might.after) / s.might.before) * 100) : 0;
  return el('div', { className: `b-side${s.won ? ' won' : ''}` },
    el('div', { className: 'b-who' }, flagOf(s.who), el('span', {}, el('small', { textContent: role }), el('b', { textContent: titled(s.name) })),
      el('span', { className: 'b-fate', textContent: s.won ? 'Победа' : 'Поражение' })),
    el('p', { className: 'b-might', title: 'Мощь: (огонь + удар) × сила полков' },
      el('span', {}, 'Мощь ', el('b', { textContent: `${s.might.before} → ${s.might.after}` })),
      el('span', {}, `полков ${fighting(s.troops)}`, s.dead ? el('b', { className: 'bad', textContent: ` · погибло ${s.dead}` }) : null),
      lost ? el('span', { className: lost >= 50 ? 'bad' : '' }, `потери ${lost}%`) : null),
    el('div', { className: 'b-troops' }, walls, ...s.troops.map(troop), !s.troops.length && !walls && el('span', { className: 'b-none', textContent: 'полков не было' })));
}

/** Мощь двух сторон одной полосой: видно, кто был сильнее. */
function scale(a: Side, d: Side): HTMLElement | null {
  const all = a.might.before + d.might.before;
  if (!all) return null;
  const node = el('div', { className: 'b-scale', title: `Мощь до боя: ${a.might.before} против ${d.might.before}` },
    el('b', { textContent: String(a.might.before) }), el('span', { className: 'beam' }, el('i')), el('b', { textContent: String(d.might.before) }));
  node.style.setProperty('--a', `${(a.might.before / all) * 100}%`);
  return node;
}

/** Лист боя; `toMap` — перейти на клетку области (нет клетки — кнопки нет), `back` — закрыть лист; `kicker` — строка над именем области. */
export function battleSheet(view: BattleView, back: () => void, toMap: (() => void) | null, kicker = `Бой за область · ${view.rounds ? roundsWord(view.rounds) : 'без боя'}`): HTMLElement {
  const sheet = el('div', { className: `sheet sh-win ${view.role}`, role: 'dialog', ariaLabel: `Бой за область ${view.place}` },
    el('div', { className: 'b-top' }, el('small', { textContent: kicker }), el('h3', { textContent: view.place }),
      el('p', { className: `b-verdict${view.bad ? ' bad' : view.role === 'watched' ? '' : ' good'}`, textContent: view.verdict }),
      el('button', { type: 'button', className: 'sh-x b-shut', textContent: '×', title: 'Закрыть', ariaLabel: 'Закрыть', onclick: back })),
    scale(view.attacker, view.defender),
    el('div', { className: 'b-sides' }, side(view.attacker, 'нападает', null), side(view.defender, 'защищается', view.fort, view.fell)),
    view.after.length ? el('ul', { className: 'b-after' }, ...view.after.map((line) => el('li', { textContent: line }))) : null,
    el('div', { className: 'b-go' }, toMap && el('button', { type: 'button', className: 'sh-label', textContent: 'На карту ›', onclick: toMap }), el('button', { type: 'button', className: 'sh-label', textContent: 'Назад', onclick: back })));
  const veil = el('div', { className: 'battle' }, sheet);
  veil.onclick = (e) => void (e.target === veil && back());
  return veil;
}
