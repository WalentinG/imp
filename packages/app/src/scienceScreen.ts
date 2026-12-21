// Вкладка «Наука»: сверху места проектов, цель и «Авто», слева науки раздела картинками, справа — выбранная, внизу её путь.
import type { TechId } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { placesOf } from '@imp/rules/modules/technology';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { autoPlan, leftTo, type Study } from './autoStudy.ts';
import { countrySpending } from './countryOrders.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { spending } from './economyNeeds.ts';
import { titled } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { openTechs, researchPlanOf, science } from './researchOrders.ts';
import { progress, scienceCard } from './scienceCard.ts';
import { sciencePath } from './sciencePath.ts';
import { BRANCHES, BRANCH_SIGN, branchOf, chainsOf, techPicture, type Branch } from './techFace.ts';
import { word } from './words.ts';

export interface ScienceScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

export function scienceScreen(first: Party, actions: { draft(next: Draft): void; study(next: Study, draft?: Draft): void }): ScienceScreen {
  const root = el('section', { className: 'eco book science' });
  let party = first;
  let chosen: TechId | null = null;
  let branch: Branch = 'Земля';
  const wide = globalThis.matchMedia?.('(min-width:1000px)');
  wide?.addEventListener('change', () => show(party));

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
      return id ? tile(id) : el('span', { className: 'tech-tile empty', title: 'Свободное место', role: 'img', ariaLabel: 'Свободное место' });
    });
    // Цель и «Авто»; при «Авто» видно, сколько останется в казне после хозяйства, дипломатии и науки.
    const toggle = button('', () => actions.study({ goal, auto: !auto }), `auto${auto ? ' on' : ''}`);
    toggle.role = 'switch';
    toggle.ariaChecked = String(auto);
    toggle.title = auto ? 'Места заполняет компьютер' : 'Пусть места заполняет компьютер';
    toggle.append(el('i'), el('span', { textContent: 'Авто' }));
    const left = auto && ((seen.state.modules[STOCK] as StockState)[me]?.money ?? 0) - (spending(seen, draft, me).money ?? 0) - countrySpending(seen, draft, me) - autoPlan(now).cost;
    const aim = el('div', { className: 'aim' },
      goal ? el('button', { type: 'button', className: 'goal', title: 'Цель', onclick: () => pick(goal) }, techPicture(goal), el('span', {}, el('b', { textContent: titled(word('tech', goal)) }), ` · ещё ${leftTo(own.known, goal, overseas)}`)) : el('span', { className: 'goal soft', textContent: auto ? 'Цели страны' : 'Цели нет' }),
      toggle,
      left !== false && el('span', { className: 'left-over', title: 'Останется в казне после хода' }, 'останется', icon('money'), el('b', { textContent: String(left) })));
    const set = (next: Draft): void => (auto ? actions.study({ goal, auto: false }, next) : actions.draft(next));
    // Путь: на широком экране — полоса внизу, на телефоне — под карточкой, чтобы не теснить цепочки.
    const path = sciencePath(chosen, own.known, overseas, tile);
    const tabs = BRANCHES.map((name) => {
      const ready = open.filter((id) => branchOf(id) === name).length;
      // Раздел открывается на том, что в нём можно изучать.
      const b = button('', () => {
        const ids = chainsOf(name, overseas).flat();
        pick(projects.find((id) => ids.includes(id)) ?? open.find((id) => ids.includes(id)) ?? ids[0]!);
      }, name === branch ? 'on' : '');
      b.title = b.ariaLabel = ready ? `${name}, можно изучать: ${ready}` : name;
      b.ariaPressed = String(name === branch);
      b.append(icon(BRANCH_SIGN[name])!, el('span', { textContent: name }));
      if (ready) b.append(el('b', { textContent: String(ready) }));
      return b;
    });
    fill(root,
      el('div', { className: 'topline places' }, ...places, aim),
      el('div', { className: 'left' },
        el('div', { className: 'branches' }, ...tabs),
        el('div', { className: 'chains' }, ...chainsOf(branch, overseas).map((ids) => el('div', { className: 'chain' }, ...ids.map(tile))))),
      el('div', { className: 'right' }, scienceCard({ seen, me, draft, set, goal, auto, aim: (id) => actions.study({ goal: goal === id ? null : id, auto }) }, chosen, stateOf(chosen), stateOf, pick), !wide?.matches && path),
      wide?.matches && path);
  }

  return { root, show };
}
