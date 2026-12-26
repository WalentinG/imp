// Свободный режим: кто ждёт приказа — фигурами, касание ведёт к нему на карте; кто спит или стоит этот ход — строкой.
import { el } from './dom.ts';
import { titled } from './economyParts.ts';

export interface Waiter {
  readonly id: string;
  /** Картинка отряда, полка или корабля. */
  readonly art: HTMLElement;
  /** Он же рисунком пером: файл в `art/letter`. */
  readonly pen: string;
  readonly name: string;
  /** Сколько их там ждёт: у полков и кораблей одной остановки. */
  readonly count: number;
  go(): void;
}

/** «каракка ×3, инженер»: одинаковые имена — одним словом с числом. */
export function tally(names: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(', ');
}

/** `wake` — разбудить всех спящих. `call` — кнопка «Следующий» или «Спать», если она нужна рядом. `asleep` и `resting` — имена спящих и оставленных стоять. */
export function waitList(waiters: readonly Waiter[], asleep: readonly string[], resting: readonly string[], call: HTMLElement | null = null, wake: (() => void) | null = null): HTMLElement {
  const total = waiters.reduce((sum, w) => sum + w.count, 0);
  const tiles = waiters.map((w) => {
    const say = `${titled(w.name)}${w.count > 1 ? `: ${w.count}` : ''} — к нему на карте`;
    return el('button', { type: 'button', className: 'waiter', title: say, ariaLabel: say, onclick: () => w.go() }, w.art, w.count > 1 && el('b', { textContent: String(w.count) }), el('span', { textContent: titled(w.name) }));
  });
  const rest = [asleep.length > 0 && `Спят: ${tally(asleep)}`, resting.length > 0 && `Стоят этот ход: ${tally(resting)}`].filter(Boolean).join(' · ');
  return el('div', { className: total ? 'waits' : 'waits done' },
    el('div', { className: 'wh' }, el('h4', { textContent: total ? `Ждут приказа: ${total}` : 'Приказы отданы всем' }), call),
    tiles.length > 0 && el('div', { className: 'waiters' }, ...tiles),
    rest && el('p', { className: 'asleep' }, rest, asleep.length > 0 && wake && el('button', { type: 'button', className: 'wakeall', textContent: 'Разбудить всех', onclick: wake })),
    total > 0 && el('p', { className: 'hint', textContent: 'Касание — к нему на карте' }));
}
