// «Наука», выбранная: картинка, что даёт, накопленное и вклад за ход ползунком; у закрытой — какие науки нужны прежде; «Сделать целью» и «Путь».
import type { Game, PowerId } from '@imp/rules';
import { TECHS, type TechId } from '@imp/rules/content';
import { brass, button, el } from './dom.ts';
import { check, type Draft } from './draft.ts';
import { titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { checkResearch, mostOf, researchPlanOf, science, startOf, stepOf, withResearch } from './researchOrders.ts';
import { techPicture } from './techFace.ts';
import { gives } from './techText.ts';
import { word } from './words.ts';

type TechState = 'known' | 'going' | 'open' | 'shut';
/** Причина отказа без кодов наук и товаров. */
const plain = (reason: string): string => titled(reason.replace(/для [a-z][A-Za-z]* /, '').replace(/[a-z][A-Za-z]*/g, (code) => word('good', word('tech', code))).replace('проектов больше, чем мест', 'все места заняты'));

/** Накопленное: полная полоса — две цены, тогда открытие наверняка (У8). */
export function progress(id: TechId, saved: number): HTMLElement {
  const bar = el('i');
  bar.style.width = `${Math.min(100, (saved * 50) / TECHS[id].price)}%`;
  return el('span', { className: 'bar' }, bar);
}

export interface CardScene {
  readonly seen: Game;
  readonly me: PowerId;
  readonly draft: Draft;
  /** Ручная правка вклада; при «Авто» она его выключает. */
  set(next: Draft): void;
  readonly goal: TechId | null;
  readonly auto: boolean;
  /** Сделать науку целью или снять цель. */
  aim(id: TechId): void;
  /** Открыть окно «Путь» выбранной науки. */
  tree(): void;
}

export function scienceCard({ seen, me, draft, set, goal, auto, aim, tree }: CardScene, id: TechId, state: TechState, stateOf: (id: TechId) => TechState, pick: (id: TechId) => void): HTMLElement {
  const own = science(seen, me);
  const saved = own.saved[id] ?? 0;
  const put = (money: number | null): void => set(withResearch(seen, draft, me, id, money));

  function control(): (HTMLElement | null)[] {
    if (state === 'known') return [el('p', { className: 'done', textContent: 'Известна' })];
    if (state === 'shut') {
      const { needs, newWorldNeeds = [] } = TECHS[id];
      const missing = [...needs, ...newWorldNeeds].filter((need) => !own.known.includes(need));
      const verdict = check(seen, { power: me, order: 'research', plan: { [id]: 0 } });
      if (!missing.length) return [el('p', { className: 'soft', textContent: verdict.ok ? '' : plain(verdict.reason) })];
      return [el('div', { className: 'needs' }, el('span', { textContent: 'Сперва' }), ...missing.map((need) => {
        const b = el('button', { type: 'button', className: `need ${stateOf(need)}`, onclick: () => pick(need) }, techPicture(need), el('span', { textContent: titled(word('tech', need)) }));
        return b;
      }))];
    }
    if (state === 'open') {
      const start = startOf(seen, draft, me, id);
      if (!('money' in start)) return [el('p', { className: 'soft', textContent: plain(start.reason) })];
      const go = button('Изучать', () => put(start.money), 'main go');
      go.append(icon('money')!, el('b', { textContent: String(start.money) }));
      return [go];
    }
    const pay = researchPlanOf(seen, draft, me)[id] ?? 0;
    const [step, most] = [stepOf(id), mostOf(id)];
    let can = pay;
    while (can < most && checkResearch(seen, draft, me, id, can + step).ok) can += step;
    const shown = el('b', { textContent: String(pay) });
    const bar = el('input', { className: 'slide', type: 'range', min: '0', max: String(most), step: String(step), value: String(pay), title: 'Вклад за ход', ariaLabel: 'Вклад за ход' });
    const fillTo = (to: number): void => bar.style.setProperty('--f', `${(to * 100) / most}%`);
    fillTo(pay);
    bar.oninput = () => {
      const to = Math.min(Number(bar.value), can);
      bar.value = String(to);
      fillTo(to);
      shown.textContent = String(to);
    };
    bar.onchange = () => put(Number(bar.value));
    return [el('div', { className: 'pay' }, icon('money'), bar, shown, brass('undo', 'Снять проект', () => put(null)))];
  }

  return el('article', { className: `pick ${state}` },
    el('div', { className: 'face' }, techPicture(id)),
    el('div', { className: 'say' },
      el('h3', { textContent: titled(word('tech', id)) }),
      el('p', { textContent: titled(gives(id)) }),
      (state === 'going' || state === 'open') && el('div', { className: 'saved', title: `накоплено ${saved}; при ${2 * TECHS[id].price} открытие наверняка` }, icon('Наука'), progress(id, saved), el('b', { textContent: `${saved}/${2 * TECHS[id].price}` }))),
    ...control(),
    el('div', { className: 'pick-acts' },
      state !== 'known' && button(id === goal ? '⚑ Цель' : '⚑ Сделать целью', () => aim(id), `aim-flag${id === goal ? ' on' : ''}`),
      button('Путь', tree, 'aim-flag tree-open')),
    auto && state !== 'known' && el('p', { className: 'soft', textContent: 'Ручной вклад выключит «Авто».' }));
}
