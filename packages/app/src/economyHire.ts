// «Хозяйство», наём: фигуры рядами и выбранный крупно — польза, цена, «−», число, «+».
import { button, el } from './dom.ts';
import { check } from './draft.ts';
import { GROUPS, type GroupName, type Kind } from './economyKinds.ts';
import { fits, leftOf, priceOf } from './economyLimits.ts';
import { countOf, orderWith, withCount, type Line } from './economyOrders.ts';
import { figure, price, science, titled, type Scene } from './economyParts.ts';
import { stepper } from './stepper.ts';
import { word } from './words.ts';

/** Кто выбран: запомненный, а без него или когда его больше не показывают — первый доступный. */
export function chosen({ seen, me }: Scene, group: GroupName, kept: string | undefined): Kind {
  const kinds = GROUPS[group].kinds(seen, me);
  return kinds.find(({ of }) => of === kept) ?? kinds.find(({ tech }) => !tech) ?? kinds[0]!;
}

export function figures({ seen, me, draft }: Scene, group: GroupName, on: string | null, pick: (of: string) => void): HTMLElement {
  const { art, order, words, kinds } = GROUPS[group];
  return el('div', { className: `figs ${art}` }, ...kinds(seen, me).map(({ of, tech, spare }) => {
    const n = countOf(seen, draft, me, { order, of });
    const b = button('', () => pick(of), [tech && 'shut', of === on && 'on'].filter(Boolean).join(' '));
    b.append(figure(art, of, spare), ...(n ? [el('b', { textContent: `+${n}` })] : []));
    b.title = titled(word(words, of));
    b.ariaLabel = [b.title, n && `нанять: ${n}`, tech && 'откроет наука'].filter(Boolean).join(', ');
    b.ariaPressed = String(of === on);
    return b;
  }));
}

export function detail(scene: Scene, group: GroupName, { of, tech, use, spare }: Kind): HTMLElement {
  const { seen, me, draft } = scene;
  const { art, order, words } = GROUPS[group];
  const line: Line = { order, of };
  const n = countOf(seen, draft, me, line);
  const cost = priceOf(line);
  // Товаров хватает, а «+» закрыт — причину цена не покажет, её говорит `check`.
  const verdict = check(seen, orderWith(seen, draft, me, line, n + 1));
  const why = !tech && !verdict.ok && Object.entries(cost).every(([code, need]) => leftOf(seen, draft, me, code) >= need) && verdict.reason;
  return el('div', { className: `one ${art}${tech ? ' shut' : ''}` },
    figure(art, of, spare),
    el('div', { className: 'about' },
      el('h3', { textContent: titled(word(words, of)) }),
      typeof use === 'string' ? el('p', { textContent: use }) : el('div', { className: 'three' }, ...use.map(([value, name]) => el('span', {}, el('b', { textContent: String(value) }), name))),
      price(scene, cost, !tech),
      tech ? science(tech) : stepper(n, (to) => fits(seen, draft, me, line, to), (to) => scene.set(withCount(seen, draft, me, line, to)), { name: word(words, of) }),
      why && el('p', { className: 'bad', textContent: why })));
}
