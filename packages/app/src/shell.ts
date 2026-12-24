// Каркас экрана: лента с флагом, разделами и «горячим текстом», вазы «Назад» и «?», два свитка, синее полотно, лист и нижние таблички. Экран даёт содержимое (`ShellParts`), каркас расставляет; вид — shell.css, масштаб — fit.ts, меню внизу — menuRibbon.ts.
import { button, el, fill } from './dom.ts';
import { seenOf } from './draft.ts';
import { icon } from './icons.ts';
import { powerName } from './names.ts';
import type { Party } from './party.ts';
import { purseOf } from './purse.ts';

export type Part = Node | string | null | false;

/** Раздел экрана — круглый знак посередине ленты. */
export interface Section {
  readonly name: string;
  /** Имя иконки (`icons.ts`) или своя картинка. */
  readonly sign: string | HTMLElement | null;
  readonly on: boolean;
  /** Число-значок у края знака; нуля не видно. */
  readonly count?: number;
  go(): void;
}

export interface ShellParts {
  /** Имя экрана: на ленте, если разделов нет, и для чтения с экрана. */
  readonly title: string;
  readonly sections?: readonly Section[];
  /** Главное число справа на ленте, пока ни на что не навели; по умолчанию — казна после хода. */
  readonly hot?: string;
  /** То же на телефоне, коротко: значок и число. */
  readonly brief?: Part;
  /** Свитки, только ПК: сверху вниз, поровну. */
  readonly left?: readonly Part[];
  readonly right?: readonly Part[];
  /** Полоса над листом: синее полотно (`cloth`) или пергамент в багете (`plate`); высота — `--top` на корне экрана. */
  readonly top?: Part;
  readonly topLook?: 'cloth' | 'plate';
  /** Лист. */
  readonly page: Part;
  /** Нижние таблички, только ПК. */
  readonly leftTag?: readonly Part[];
  readonly rightTag?: readonly Part[];
  /** Что скажет ваза «?»: короткие строки. */
  readonly help?: readonly string[];
}

/** Куда ведут кнопки каркаса; даёт `gameScreen.ts`. */
export interface ShellExits {
  /** «Назад» — на карту. */
  back(): void;
  /** Флаг с годом — итог прошлого хода. */
  report(): void;
}

export interface Shell {
  readonly root: HTMLElement;
  show(party: Party, parts: ShellParts): void;
}

/** `exits: null` — экран без выхода на карту (итог, предложения): ни вазы «Назад», ни стрелки, ни меню-ленты; дальше ведёт его своя кнопка. */
export function shell(className: string, exits: ShellExits | null): Shell {
  const part = (name: string): HTMLElement => el('div', { className: name });
  const [who, mid, hotText, top, page, left, right, leftTag, rightTag] = [part('sh-who'), part('sh-mid'), part('sh-hot'), part('sh-top'), part('sh-page'), part('sh-in'), part('sh-in'), part('sh-tag l'), part('sh-tag r')];
  const roll = (side: string, inside: HTMLElement): HTMLElement => el('aside', { className: `sh-roll ${side}` }, inside);
  const help = el('div', { className: 'sh-help', hidden: true, onclick: () => void (help.hidden = true) });
  const urn = (side: string, name: string, sign: Node | string, go: () => void): HTMLElement => {
    const b = button('', go, `sh-urn ${side}`);
    b.ariaLabel = name;
    b.dataset.hot = name;
    b.append(sign);
    return b;
  };
  const arrow = (): HTMLElement => el('img', { src: 'art/shell/back.svg', alt: '' });
  const back = button('', () => exits?.back(), 'sh-back');
  back.hidden = !exits;
  back.ariaLabel = 'Назад, на карту';
  back.append(arrow());
  const ask = urn('r', 'Подсказка', el('b', { textContent: '?' }), () => void (help.hidden = !help.hidden));
  const stage = el('div', { className: 'sh-stage' },
    el('div', { className: 'sh-main' }, top, el('div', { className: 'sh-sheet' }, page)),
    roll('l', left), roll('r', right),
    exits ? urn('l', 'Назад, на карту', arrow(), exits.back) : el('i', { className: 'sh-urn l' }), ask,
    el('header', { className: 'sh-rib' }, back, who, mid, hotText),
    leftTag, rightTag, help);
  const root = el('section', { className: `shell ${className}${exits ? '' : ' sh-alone'}` }, stage);
  let section = '';

  function show(party: Party, parts: ShellParts): void {
    const { me, draft, game } = party;
    const sections = parts.sections ?? [];
    // Перерисовка не должна уводить клавиатуру с кнопки.
    const focus = root.contains(document.activeElement) ? keyOf(document.activeElement!) : null;
    const { money } = purseOf(seenOf(party), draft, me);
    root.ariaLabel = parts.title;
    const land = exits ? button('', exits.report, 'sh-land') : el('span', { className: 'sh-land' });
    if (exits) land.dataset.hot = 'Итог прошлого хода';
    land.append(el('img', { className: 'flag', src: `art/flags/${me}.svg`, alt: '' }), `${powerName(me)} · ${game.state.year}`);
    fill(who, land);
    fill(mid, ...(sections.length ? sections.map(sectionButton) : [el('h2', { textContent: parts.title })]));
    mid.classList.toggle('many', sections.length > 5);
    mid.role = sections.length ? 'group' : null;
    hotText.dataset.main = parts.hot ?? `Казна после хода: ${said(money)}`;
    // Полная строка и короткая: какую показать, решает вид — ПК или телефон.
    const over = hoverText(root);
    fill(hotText, el('span', { className: 'sh-pc', textContent: over ?? hotText.dataset.main }), el('span', { className: 'sh-ph' }, ...(parts.brief === undefined ? [icon('money'), said(money)] : [parts.brief])));
    top.hidden = !parts.top;
    top.classList.toggle('plate', parts.topLook === 'plate');
    fill(top, parts.top ?? null);
    fill(left, ...(parts.left ?? []));
    fill(right, ...(parts.right ?? []));
    fill(page, parts.page);
    for (const [tag, own] of [[leftTag, parts.leftTag], [rightTag, parts.rightTag]] as const) {
      tag.hidden = !own;
      fill(tag, ...(own ?? []));
    }
    ask.hidden = !parts.help?.length;
    fill(help, el('div', {}, el('h3', { textContent: parts.title }), ...(parts.help ?? []).map((line) => el('p', { textContent: line }))));
    const now = sections.find((s) => s.on)?.name ?? '';
    if (now !== section) [section, page.scrollTop, help.hidden] = [now, 0, true];
    if (focus) [...root.querySelectorAll<HTMLElement>('button,input')].find((node) => keyOf(node) === focus)?.focus({ preventScroll: true });
  }
  return { root, show };
}

function sectionButton({ name, sign, on, count, go }: Section): HTMLElement {
  const b = button('', go, on ? 'sh-sign on' : 'sh-sign');
  b.ariaLabel = count ? `${name}: ${count}` : name;
  b.dataset.hot = name;
  b.ariaPressed = String(on);
  b.append(...[typeof sign === 'string' ? icon(sign) : sign].filter((s) => s !== null));
  if (count) b.append(el('b', { textContent: String(count) }));
  return b;
}

/** Долг пишется с настоящим минусом. */
const said = (n: number): string => String(n).replace('-', '−');

/** Узнать тот же элемент после перерисовки: имя без числа. */
const keyOf = (node: Element): string => `${node.tagName} ${(node.ariaLabel ?? node.textContent ?? '').replace(/\d+/g, '')}`;

/** Слова у самого глубокого элемента: `data-hot`, а нет его — `title`. */
const textAt = (node: Element | null | undefined): string | undefined => {
  const near = node?.closest<HTMLElement>('[data-hot],[title]');
  return near?.dataset.hot ?? near?.title;
};
const hoverText = (root: HTMLElement): string | undefined => textAt([...root.querySelectorAll(':hover')].at(-1));

/** «Горячий текст»: имя того, что под курсором или в фокусе, пишется справа на ленте открытого экрана. Один слушатель на всю партию: он видит и меню внизу. */
export function watchHot(game: HTMLElement): void {
  const say = (event: Event): void => {
    const line = game.querySelector<HTMLElement>('.shell:not([hidden]) .sh-hot');
    if (line) line.firstElementChild!.textContent = textAt(event.target as Element) ?? line.dataset.main ?? '';
  };
  game.addEventListener('mouseover', say);
  // Касание меню открыло другой экран: на его ленте не должно остаться прежнее слово.
  game.addEventListener('click', (event) => (event.target as Element).isConnected && say(event));
  game.addEventListener('focusin', (event) => (event.target as Element).matches(':focus-visible') && say(event));
}
