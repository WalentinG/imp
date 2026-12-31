// Итог мерки «сопротивление» двумя таблицами Markdown: числа держав по ходам и война, победа, эндшпиль, лидер.
import { table } from '../report.ts';
import { FLIPS, FOES, STALL, mean, median } from './count.ts';
import { FIELDS, LEADS, MARKS, MINORS, SEA, type Line } from './game.ts';

const num = (n: number, digits = 1): string => (Number.isNaN(n) ? '—' : n.toFixed(digits).replace(/[.,]0+$/, '').replace('.', ','));
const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}%` : '—');
const some = <T>(list: readonly (T | null | undefined)[]): T[] => list.filter((x): x is T => x != null);

const HEAD = ['К ходу', 'Партий; держав', 'Полков', 'Рабочих', 'Наук', 'Купцов', 'Боевых кораблей', 'Областей', 'Казна', 'Приход еды', 'Едоков', 'Умерло от голода', 'Дорог', 'Железных дорог'];
const SEAS = { 'navy/battle': 'Морских боёв', 'navy/caught': 'Пойманных грузов', 'navy/raided': 'Обстрелов у порта', 'navy/landing': 'Состоявшихся высадок' } as const;
const WAR = { any: 'Ходов войны без единой атаки', powers: 'Ходов войны с державами без атаки на державу', minors: 'Ходов войны с малыми странами без атаки на малую' } as const;

export function resistReport(all: readonly Line[]): string {
  const won = all.filter((l) => l.winner);
  const sum = (f: (l: Line) => number): number => all.reduce((s, l) => s + f(l), 0);
  const since = (key: 'four' | 'three'): string => { const list = some(all.map((l) => l[key])); return `${num(median(list))} (в ${list.length} из ${all.length} партий)`; };
  const growth = MARKS.map((turn) => {
    const games = all.filter((l) => l.marks[turn]);
    const rows = games.flatMap((l) => l.marks[turn]!);
    return `| ${[turn, `${games.length}; ${rows.length}`, ...FIELDS.map((f) => num(mean(rows.map((r) => r[f])), f === 'money' ? 0 : 1))].join(' | ')} |`;
  });
  const rest: [string, string][] = [
    ...(['any', ...FOES] as const).map((key): [string, string] => [WAR[key], `${pct(sum((l) => l.war[key].idle), sum((l) => l.war[key].turns))} (${sum((l) => l.war[key].idle)} из ${sum((l) => l.war[key].turns)})`]),
    ...SEA.map((type): [string, string] => [`${SEAS[type]} на партию`, num(mean(some(all.map((l) => l.sea?.[type]))))]),
    ['Партий с победой', `${won.length} из ${all.length}`],
    ['Ход победы, медиана', num(median(won.map((l) => l.turns)))],
    [`Ходов, когда лидер стоит без прироста дольше ${STALL} ходов, на партию`, num(mean(all.map((l) => l.stall)))],
    [`Областей, сменивших хозяина ${FLIPS} раза и чаще, на партию`, num(mean(all.map((l) => l.flips)))],
    ['Держав ≤4 с хода, медиана', since('four')],
    ['Держав ≤3 с хода, медиана', since('three')],
    ...[...MINORS, 'end' as const].map((t): [string, string] => [`Малых стран живо ${t === 'end' ? 'в конце' : `на ходу ${t}`}`, num(mean(some(all.map((l) => l.minors[t]))))]),
    ['Ходов от «держав ≤3» до победы, медиана', num(median(won.filter((l) => l.three !== null).map((l) => l.turns - l.three!)))],
    ...LEADS.flatMap((t): [string, string][] => {
      const leads = some(all.map((l) => (l.lead[t] ? { ...l.lead[t]!, need: l.need } : null)));
      const at = (f: (l: (typeof leads)[number]) => number): string => num(mean(leads.map(f)));
      return [
        [`Ход ${t}: у первого областей / нужно для победы`, `${at((l) => l.first)} / ${at((l) => l.need)}`],
        [`Ход ${t}: у второго областей`, at((l) => l.second)],
        [`Ход ${t}: держав воюет с первым`, at((l) => l.foes)],
      ];
    }),
  ];
  return [`Партий ${all.length}`, '', table(HEAD, growth), '', table(['Мерка', 'Значение'], rest.map(([name, value]) => `| ${name} | ${value} |`))].join('\n');
}
