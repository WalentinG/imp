// Правая половина «Науки»: развёрнутый свиток — разделы и список наук; медали на шнуре выбирают, какие науки показать.
import { TECHS, TECH_IDS, isNewWorldTech, type TechId } from '@imp/rules/content';
import { pathTo } from './autoStudy.ts';
import { button, el } from './dom.ts';
import { titled } from './economyParts.ts';
import { check } from './draft.ts';
import { icon } from './icons.ts';
import { startOf } from './researchOrders.ts';
import { needsOf } from './sciencePath.ts';
import { cost, flags, goalFlag, lens, nameOf, plain, type ScienceScene } from './scienceParts.ts';
import { emptyNote, heading, named } from './shellParts.ts';
import { BRANCHES, BRANCH_SIGN, branchOf, techPicture, type Branch } from './techFace.ts';
import { gives } from './techText.ts';

/** Медали: можно изучать, все, изученные, путь к цели. */
export const LOOKS = { open: 'Можно изучать', all: 'Все науки', known: 'Изученные', way: 'Путь к цели' } as const;
/** Те же, коротко: на телефоне они в одной строке с «Авто». */
const SHORT: Readonly<Record<keyof typeof LOOKS, string>> = { open: 'Можно', all: 'Все', known: 'Изучены', way: 'К цели' };
export type Look = keyof typeof LOOKS;

export interface Choice {
  readonly look: Look;
  /** Раздел; `null` — все. */
  readonly branch: Branch | null;
}

const here = (overseas: boolean): TechId[] => TECH_IDS.filter((id) => overseas || !isNewWorldTech(id));

/** Какие науки в списке и в каком порядке: открытые — сперва самые дешёвые по нынешней цене, — потом закрытые, потом изученные. Изученные отдельно — от новых к старым. Путь — по шагам. */
export function listed(scene: ScienceScene, { look, branch }: Choice): TechId[] {
  if (look === 'way') return scene.goal ? pathTo(scene.goal, scene.overseas).filter((id) => !scene.known.includes(id)) : [];
  const ids = here(scene.overseas).filter((id) => !branch || branchOf(id) === branch);
  if (look === 'known') return scene.known.filter((id) => ids.includes(id)).reverse();
  const of = (state: string): TechId[] => ids.filter((id) => scene.state(id) === state);
  const open = of('open').sort((a, b) => scene.price(a).price - scene.price(b).price || scene.price(b).less - scene.price(a).less);
  return look === 'open' ? open : [...open, ...of('shut').sort((a, b) => TECHS[a].tier - TECHS[b].tier), ...of('known')];
}

/** Чего ждёт закрытая наука. */
export function waits(scene: ScienceScene, id: TechId): string {
  const missing = needsOf(id, scene.overseas).filter((need) => !scene.known.includes(need));
  if (missing.length) return `сперва: ${missing.map(nameOf).join(', ')}`;
  const verdict = check(scene.seen, { power: scene.me, order: 'research', plan: { [id]: 0 } });
  return verdict.ok ? '' : plain(verdict.reason);
}

/** Когда изучена — вместо цены: своё уже не купишь. */
const learned = (scene: ScienceScene, id: TechId): HTMLElement => {
  const year = scene.year(id);
  return el('span', { className: 'sci-cost' }, el('small', { textContent: year ? `${year} год` : 'с начала' }), flags(scene, id));
};

function row(scene: ScienceScene, id: TechId, best: boolean): HTMLElement {
  const state = scene.state(id);
  const face = named(button('', () => scene.look(id), 'sci-body'), nameOf(id));
  const text = state === 'shut' ? waits(scene, id) : titled(gives(id));
  face.append(techPicture(id), el('span', { className: 'sci-say' }, el('b', { textContent: nameOf(id) }), el('span', { textContent: text }), best && el('em', { textContent: 'выгоднее всего' })), state === 'known' ? learned(scene, id) : cost(scene, id));
  let act: HTMLElement;
  if (state === 'open') {
    const start = startOf(scene.seen, scene.draft, scene.me, id);
    const money = 'money' in start ? start.money : null;
    const add = named(button('+', () => money !== null && scene.put(id, money), 'sh-coin'), 'money' in start ? `Изучать: ${nameOf(id)}, ${money} за ход` : plain(start.reason));
    add.disabled = money === null;
    act = add;
  } else act = el('i', { className: 'sci-done', textContent: state === 'known' ? '✓' : state === 'going' ? '…' : '' });
  return el('div', { className: `sci-row ${state}${id === scene.goal ? ' goal' : ''}` }, face, el('div', { className: 'sci-two' }, lens(scene, id), state === 'known' ? el('i') : goalFlag(scene, id)), act);
}

export function scienceList(scene: ScienceScene, choice: Choice): HTMLElement {
  const ids = listed(scene, choice);
  // Самая дешёвая из открытых — и только если подешевела: полная цена первой науки — не находка.
  const first = ids.find((id) => scene.state(id) === 'open');
  const best = first && scene.price(first).less > 0 ? first : null;
  if (ids.length) return el('div', { className: `sci-list ${choice.look}` }, ...ids.map((id) => row(scene, id, choice.look !== 'way' && id === best)));
  return el('div', { className: 'sci-list' }, choice.look === 'way' ? emptyNote('Наука', 'Выберите цель: ⚑ у любой науки') : emptyNote('Наука', choice.look === 'known' ? 'Здесь пока ничего не изучено' : 'Здесь сейчас нечего изучать'));
}

/** Шесть разделов и «Все»; число — сколько наук можно изучать, а в «Изученных» — сколько изучено. */
export function branches(scene: ScienceScene, choice: Choice, go: (branch: Branch | null) => void): HTMLElement {
  const mine = choice.look === 'known';
  const open = here(scene.overseas).filter((id) => scene.state(id) === (mine ? 'known' : 'open'));
  const one = (name: Branch | null): HTMLElement => {
    const n = open.filter((id) => !name || branchOf(id) === name).length;
    const b = named(button('', () => go(name)), `${name ?? 'Все разделы'}: ${mine ? 'изучено' : 'можно изучать'} ${n}`);
    b.ariaPressed = String(choice.look !== 'way' && choice.branch === name);
    b.append(...[name && icon(BRANCH_SIGN[name]), el('span', { textContent: name ?? 'Все' }), n > 0 && el('b', { textContent: String(n) })].filter((x) => x instanceof Node));
    return b;
  };
  return el('div', { className: 'sci-branches' }, ...BRANCHES.filter((name) => scene.overseas || name !== 'Новый Свет').map(one), one(null));
}

/** Медали: на ПК — на шнуре справа, на телефоне — ряд кнопок. */
export function medals(choice: Choice, go: (look: Look) => void): HTMLElement {
  return el('div', { className: 'sci-medals' }, ...(Object.keys(LOOKS) as Look[]).map((look) => {
    const b = named(button('', () => go(look), `sci-medal ${look}`), LOOKS[look]);
    b.ariaPressed = String(look === choice.look);
    b.append(el('i', {}, el('img', { src: `art/science/${look}.svg`, alt: '' })), el('span', { className: 'sh-pc', textContent: LOOKS[look] }), el('span', { className: 'sh-ph', textContent: SHORT[look] }));
    return b;
  }));
}

/** Свиток: закатанный верх на точёных катушках, под ним лист со списком. */
export const scroll = (title: string, head: HTMLElement, list: HTMLElement): HTMLElement =>
  el('div', { className: 'sci-scroll' }, ...['tl', 'tr', 'bl', 'br'].map((at) => el('i', { className: `sci-knob ${at}` })), el('div', { className: 'sci-sheet' }, list), el('div', { className: 'sci-head' }, heading(title), head));
