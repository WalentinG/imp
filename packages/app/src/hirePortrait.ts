// Найм, левая половина листа: портрет в овальной раме, имя рода, числа, зачем он, кого бьёт и кого боится, с кем его ставить.
import { button, el } from './dom.ts';
import { isPc } from './fit.ts';
import { figure, titled } from './economyParts.ts';
import type { Stats } from './economyKinds.ts';
import type { Face, Recruit, Side } from './hireRoster.ts';
import { icon } from './icons.ts';
import { named } from './shellParts.ts';

export interface Portrait {
  readonly root: HTMLElement;
  /** Показать разницу чисел с другим; `null` — убрать. */
  compare(other: Stats | null): void;
}

/** «Лёгкая пехота · Застрельщики» — для ленты и чтения с экрана. */
export const faceName = ({ name, kind }: Face): string => (kind === name ? titled(name) : `${titled(name)} · ${kind}`);

/** Число и разница с тем, на кого навели. */
function numbers(stats: Stats): { root: HTMLElement; compare: Portrait['compare'] } {
  const rows = stats.map(([name, n]) => ({ name, n, gap: el('em') }));
  return {
    root: el('dl', { className: 'hr-nums' }, ...rows.map(({ name, n, gap }) => el('div', {}, el('dt', { textContent: name }), el('dd', {}, gap, String(n))))),
    compare(other) {
      for (const { name, n, gap } of rows) {
        const by = (other?.find(([own]) => own === name)?.[1] ?? n) - n;
        gap.textContent = by > 0 ? `+${by}` : by < 0 ? `−${-by}` : '';
        gap.className = by > 0 ? 'hr-up' : 'hr-dn';
      }
    },
  };
}

export function portrait(who: Recruit, all: readonly Recruit[], pick: (id: string) => void): Portrait {
  const { root: nums, compare } = numbers(who.stats);
  /** Картинка-кнопка: касание открывает этот род, наведение сравнивает. */
  const face = (one: Face, look: string, ...more: HTMLElement[]): HTMLElement => {
    const b = named(button('', () => pick(one.id), `sh-bare ${look}`), faceName(one));
    b.append(figure(one.art, one.of), ...more);
    b.onmouseenter = () => compare(one.stats);
    b.onmouseleave = () => compare(null);
    return b;
  };
  const side = ({ title, mood, faces, signs, text }: Side): HTMLElement =>
    el('div', { className: `hr-side hr-${mood}` }, el('h3', { textContent: title }),
      el('div', {},
        (faces.length > 0 || signs.length > 0) && el('div', { className: 'hr-faces' },
          ...faces.slice(0, isPc() ? 3 : 2).map((one) => face(one, 'hr-foe', el('span', { textContent: titled(one.name) }))),
          ...signs.map(icon)),
        el('p', { textContent: text })));

  const root = el('section', { className: `hr-one${who.tech ? ' shut' : ''}` },
    el('div', { className: 'hr-head' },
      el('div', { className: 'hr-oval' }, figure(who.art, who.of)),
      el('div', {}, el('h1', { textContent: titled(who.name) }), who.note !== '' && el('p', { className: 'hr-kind', textContent: titled(who.note) }), nums)),
    el('p', { className: 'hr-lead', textContent: who.lead }),
    el('div', { className: 'hr-sides' }, side(who.up), side(who.down)),
    el('div', { className: 'hr-pals' }, el('b', { textContent: who.pals.title }), ...who.pals.ids.flatMap((id) => all.find((one) => one.id === id) ?? []).map((one) => face(one, 'hr-pal')), el('p', { textContent: who.pals.text })));
  return { root, compare };
}
