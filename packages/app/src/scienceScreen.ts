// Вкладка «Наука»: сверху места проектов, слева науки раздела картинками, справа — выбранная.
import type { TechId } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { placesOf } from '@imp/rules/modules/technology';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { titled } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { openTechs, researchPlanOf, science } from './researchOrders.ts';
import { progress, scienceCard } from './scienceCard.ts';
import { BRANCHES, BRANCH_SIGN, branchOf, chainsOf, techPicture, type Branch } from './techFace.ts';
import { word } from './words.ts';

export interface ScienceScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

export function scienceScreen(first: Party, actions: { draft(next: Draft): void }): ScienceScreen {
  const root = el('section', { className: 'eco book science' });
  let party = first;
  let chosen: TechId | null = null;
  let branch: Branch = 'Земля';

  function pick(tech: TechId): void {
    chosen = tech;
    branch = branchOf(tech);
    show(party);
  }

  function show(now: Party): void {
    party = now;
    const { me, draft } = now;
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
      const node = el('button', { type: 'button', className: `tech-tile ${state}${id === chosen ? ' on' : ''}`, title: name, ariaLabel: name, onclick: () => pick(id) }, techPicture(id), state === 'going' && progress(id, own.saved[id] ?? 0));
      node.ariaPressed = String(id === chosen);
      return node;
    }

    const places = Array.from({ length: Math.max(placesOf(own.known), projects.length) }, (_, i) => {
      const id = projects[i];
      return id ? tile(id) : el('span', { className: 'tech-tile empty', title: 'Свободное место', role: 'img', ariaLabel: 'Свободное место' });
    });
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
      el('div', { className: 'topline places' }, ...places),
      el('div', { className: 'left' },
        el('div', { className: 'branches' }, ...tabs),
        el('div', { className: 'chains' }, ...chainsOf(branch, overseas).map((ids) => el('div', { className: 'chain' }, ...ids.map(tile))))),
      el('div', { className: 'right' }, scienceCard({ seen, me, draft, set: actions.draft }, chosen, stateOf(chosen), stateOf, pick)));
  }

  return { root, show };
}
