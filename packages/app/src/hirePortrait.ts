// Найм, левая половина листа: портрет в овальной раме, имя рода, числа, зачем он, кого бьёт и кого боится, с кем его ставить, во что он растёт. Кнопка «Летопись» открывает лист приёмов (loreSheet.ts).
import type { Arm, RegimentKind } from '@imp/rules/content';
import { button, el } from './dom.ts';
import { isPc } from './fit.ts';
import { figure, titled } from './economyParts.ts';
import type { Stats } from './economyKinds.ts';
import { growthRow } from './hireGrowthRow.ts';
import type { Face, Recruit, Side } from './hireRoster.ts';
import { icon } from './icons.ts';
import { loreSheet } from './loreSheet.ts';
import { siegePage } from './siegePage.ts';
import { named } from './shellParts.ts';

export interface Portrait {
  readonly root: HTMLElement;
  /** Показать разницу чисел с другим; `null` — убрать. */
  compare(other: Stats | null): void;
}

/** «Лёгкая пехота · Застрельщики» — для ленты и чтения с экрана. */
export const faceName = ({ name, kind }: Face): string => (kind === name ? titled(name) : `${titled(name)} · ${kind}`);

/** Число и разница с тем, на кого навели. `show` — числа другого вида и чем он отличается от своего; `null` — снова свои. */
function numbers(stats: Stats): { root: HTMLElement; compare: Portrait['compare']; show: Portrait['compare'] } {
  const rows = stats.map(([name, n]) => ({ name, n, gap: el('em'), said: el('span', { textContent: String(n) }) }));
  let shown: Stats | null = null;
  return {
    root: el('dl', { className: 'hr-nums' }, ...rows.map(({ name, gap, said }) => el('div', {}, el('dt', { textContent: name }), el('dd', {}, gap, said)))),
    show(other) {
      shown = other;
      for (const { name, n, said } of rows) said.textContent = String(other?.find(([own]) => own === name)?.[1] ?? n);
      this.compare(null);
    },
    compare(on) {
      // Навели на соперника, пока смотрят другой вид, — разницу не мешаем.
      const other = shown ?? on;
      for (const { name, n, gap } of rows) {
        const by = (other?.find(([own]) => own === name)?.[1] ?? n) - n;
        gap.textContent = by > 0 ? `+${by}` : by < 0 ? `−${-by}` : '';
        gap.className = by > 0 ? 'hr-up' : 'hr-dn';
      }
    },
  };
}

export function portrait(who: Recruit, all: readonly Recruit[], pick: (id: string) => void): Portrait {
  const digits = numbers(who.stats);
  const { root: nums, compare } = digits;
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

  const oval = el('div', { className: 'hr-oval' }, figure(who.art, who.of));
  const kind = el('p', { className: 'hr-kind', textContent: titled(who.note) });
  /** На портрете — другой вид того же рода: его фигура, имя и числа. */
  const growing = who.growth && growthRow(who.growth, who.of, (step) => {
    oval.replaceChildren(figure(who.art, step?.of ?? who.of));
    oval.classList.toggle('shut', !!step?.tech);
    kind.textContent = titled(step?.name ?? who.note);
    digits.show(step?.stats ?? null);
  });
  const lore = who.growth && button('Летопись', () => {
    const one = (arm: Arm): { of: RegimentKind; tech: string | null } => all.find(({ id }) => id === arm) as Recruit & { of: RegimentKind };
    const sheet = loreSheet(who.of as RegimentKind, () => siegePage((arm) => (one(arm).tech ? null : one(arm).of), one), () => (sheet.remove(), lore!.focus({ preventScroll: true })));
    root.closest('.sh-stage')!.append(sheet);
  }, 'sh-label hr-lore');

  const root = el('section', { className: `hr-one${who.tech ? ' shut' : ''}` },
    el('div', { className: 'hr-head' },
      oval,
      el('div', {}, el('h1', { textContent: titled(who.name) }), who.note !== '' && kind, nums)),
    el('div', { className: 'hr-lead' }, el('p', { textContent: who.lead }), lore ?? null),
    el('div', { className: 'hr-sides' }, side(who.up), side(who.down)),
    el('div', { className: 'hr-pals' }, el('b', { textContent: who.pals.title }), ...who.pals.ids.flatMap((id) => all.find((one) => one.id === id) ?? []).map((one) => face(one, 'hr-pal')), el('p', { textContent: who.pals.text })),
    growing ?? null);
  return { root, compare };
}
