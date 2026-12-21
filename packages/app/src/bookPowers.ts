// Раздел «Державы» «Книги» (в оригинале Game Status, F5): счёт шести держав — области к победе и то, что видно всем.
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { powersOf, type PowerInfo } from './powers.ts';
import { powerName } from './words.ts';

export interface BookPage {
  readonly name: string;
  /** Имя иконки для `icon()`. */
  readonly sign: string;
  render(party: Party): HTMLElement;
}

const STATE = { won: 'победа', first: 'впереди', fallen: 'пала' } as const;

/** Число с картинкой; имя — в подсказке. */
const stat = (pic: HTMLElement | null, n: number, said: string): HTMLElement =>
  el('span', { className: `pst${n ? '' : ' zero'}`, title: said, role: 'img', ariaLabel: said }, pic, el('b', { textContent: String(n) }));

function row(p: PowerInfo, needed: number): HTMLElement {
  const fallen = p.state === 'fallen';
  const bar = el('span', { className: 'lv' }, el('i'));
  (bar.firstChild as HTMLElement).style.width = `${Math.min(100, Math.round((p.held * 100) / needed))}%`;
  const held = `области Старого Света: ${p.held}, для победы нужно ${needed}`;
  return el('li', { className: ['prow', p.me ? 'me' : '', p.state ?? ''].join(' ').trim() },
    el('img', { className: 'flag', src: `art/flags/${p.id}.svg`, alt: '' }),
    el('span', { className: 'pn' }, powerName(p.id), p.state && el('small', { textContent: STATE[p.state] })),
    el('span', { className: 'pheld', title: held, role: 'img', ariaLabel: fallen ? 'пала' : held }, bar, el('b', { textContent: fallen ? '—' : `${p.held}/${needed}` })),
    !fallen && el('span', { className: 'pstats' },
      stat(icon('arm:lineInfantry'), p.regiments, `полков видно: ${p.regiments}`),
      stat(icon('ship:battle'), p.ships, `кораблей видно: ${p.ships}`),
      stat(icon('Наука'), p.sciences, `открыто наук: ${p.sciences}`)));
}

export function powersPage(): BookPage {
  return {
    name: 'Державы',
    sign: 'capital',
    render(party) {
      const { needed, powers } = powersOf(party, seenOf(party));
      return el('div', { className: 'bpage powers' },
        el('p', { className: 'pneed', title: 'Победа — у державы, которая соберёт столько областей Старого Света' }, icon('capital'), el('span', { textContent: `для победы ${needed} областей` })),
        el('ol', { className: 'plist' }, ...powers.map((p) => row(p, needed))));
    },
  };
}
