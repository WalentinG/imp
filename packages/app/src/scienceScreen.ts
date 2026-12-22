// Вкладка «Наука»: слева науки раздела картинками, справа места проектов, цель с «Авто» и выбранная; её путь — окном по кнопке.
import type { TechId } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { placesOf } from '@imp/rules/modules/technology';
import { PURSE, autoPlan, leftTo, scienceMoney, type Study } from './autoStudy.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { titled } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { openTechs, researchPlanOf, science } from './researchOrders.ts';
import { progress, scienceCard } from './scienceCard.ts';
import { scienceTree } from './scienceTree.ts';
import { BRANCHES, BRANCH_SIGN, branchOf, chainsOf, techPicture, type Branch } from './techFace.ts';
import { shell, type Section, type ShellExits } from './shell.ts';
import { word } from './words.ts';

export interface ScienceScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

export function scienceScreen(first: Party, actions: { draft(next: Draft): void; study(next: Study, draft?: Draft): void }, exits: ShellExits): ScienceScreen {
  const view = shell('science-screen', exits);
  const sheet = el('div', { className: 'eco book science' });
  let party = first;
  let chosen: TechId | null = null;
  let branch: Branch = 'Земля';
  /** Открыто ли окно «Путь». */
  let tree = false;
  /** Окно лежит поверх всей игры, нижнее меню тоже, поэтому оно вне листа. */
  let veil: HTMLElement | null = null;

  function pick(tech: TechId): void {
    chosen = tech;
    branch = branchOf(tech);
    show(party);
  }

  function show(now: Party): void {
    party = now;
    const { me, draft, study } = now;
    const { goal, auto } = study;
    const seen = seenOf(now);
    const own = science(seen, me);
    const plan = researchPlanOf(seen, draft, me);
    const projects = Object.keys(plan) as TechId[];
    const overseas = newWorld(seen.state.settings).size > 0;
    const open = openTechs(seen, draft, me);
    if (!chosen) {
      chosen = projects[0] ?? open[0] ?? 'landEnclosure';
      branch = branchOf(chosen);
    }
    const stateOf = (id: TechId): 'known' | 'going' | 'open' | 'shut' => (own.known.includes(id) ? 'known' : id in plan ? 'going' : open.includes(id) ? 'open' : 'shut');
    const SAID = { known: 'известна', going: 'изучается', open: 'можно изучать', shut: 'закрыта' };

    function tile(id: TechId): HTMLElement {
      const state = stateOf(id);
      const name = `${titled(word('tech', id))} — ${SAID[state]}`;
      const node = el('button', { type: 'button', className: `tech-tile ${state}${id === chosen ? ' on' : ''}`, title: name, ariaLabel: name, onclick: () => pick(id) }, techPicture(id), state === 'going' && progress(id, own.saved[id] ?? 0), id === goal && el('i', { className: 'flg', textContent: '⚑', title: 'Цель' }));
      node.ariaPressed = String(id === chosen);
      return node;
    }

    const places = Array.from({ length: Math.max(placesOf(own.known), projects.length) }, (_, i) => {
      const id = projects[i];
      return id ? tile(id) : el('span', { className: 'tech-tile empty', title: 'Свободное место', role: 'img', ariaLabel: 'Свободное место' }, icon('Наука'));
    });
    // Цель и «Авто»; при «Авто» видно, сколько останется в казне после хозяйства, рынка, дипломатии и науки.
    const toggle = button('', () => actions.study({ goal, auto: !auto }), `auto${auto ? ' on' : ''}`);
    toggle.role = 'switch';
    toggle.ariaChecked = String(auto);
    toggle.title = auto ? 'Места заполняет компьютер' : 'Пусть места заполняет компьютер';
    toggle.append(el('i'), el('span', { textContent: 'Авто' }));
    const left = auto && scienceMoney(now) + PURSE - autoPlan(now).cost;
    const aim = el('div', { className: 'goalbar' },
      goal
        ? el('button', { type: 'button', className: 'goal', title: 'Цель', onclick: () => pick(goal) }, el('i', { className: 'flag-sign', textContent: '⚑' }), techPicture(goal), el('span', {}, el('b', { textContent: titled(word('tech', goal)) }), el('small', { textContent: `ещё ${leftTo(own.known, goal, overseas)}` })))
        : el('span', { className: 'goal soft' }, el('i', { className: 'flag-sign', textContent: '⚑' }), auto ? 'Цель выбирает страна' : 'Цель не выбрана'),
      toggle,
      left !== false && el('span', { className: 'left-over', title: 'Останется в казне после хода' }, 'останется', icon('money'), el('b', { textContent: String(left) })));
    const set = (next: Draft): void => (auto ? actions.study({ goal, auto: false }, next) : actions.draft(next));
    const sections: Section[] = BRANCHES.map((name) => ({
      name, sign: BRANCH_SIGN[name], on: name === branch,
      count: open.filter((id) => branchOf(id) === name).length,
      // Раздел открывается на том, что в нём можно изучать.
      go: () => {
        const ids = chainsOf(name, overseas).flat();
        pick(projects.find((id) => ids.includes(id)) ?? open.find((id) => ids.includes(id)) ?? ids[0]!);
      },
    }));
    fill(sheet,
      el('div', { className: 'topline places' }, el('h4', { textContent: 'Изучаются' }), el('div', { className: 'slots' }, ...places), aim),
      el('div', { className: 'left' },
        el('div', { className: 'chains' }, ...chainsOf(branch, overseas).map((ids) => el('div', { className: 'chain' }, ...ids.map(tile))))),
      el('div', { className: 'right' }, scienceCard({ seen, me, draft, set, goal, auto, overseas, aim: (id) => actions.study({ goal: goal === id ? null : id, auto }), tree: () => ((tree = true), show(party)) }, chosen, stateOf(chosen), stateOf, pick)));
    view.show(now, { title: 'Наука', sections, page: sheet, help: ['Знаки наверху — разделы; число — сколько наук можно изучать.', 'Цель ведёт к нужной науке, «Авто» заполняет места само.', 'Чем больше накоплено, тем вернее открытие.'] });
    veil?.remove();
    veil = tree ? document.body.appendChild(scienceTree(chosen, own.known, overseas, tile, () => ((tree = false), show(party)))) : null;
  }

  return { root: view.root, show };
}
