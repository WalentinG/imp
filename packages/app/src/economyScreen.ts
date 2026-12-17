// Вкладка «Хозяйство»: полоса склада, пять разделов и карточки открытого. Что в разделе — в его файле `economy*.ts`.
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { army } from './economyArmy.ts';
import { stockBar } from './economyBar.ts';
import type { Scene } from './economyCards.ts';
import { fleet } from './economyFleet.ts';
import { lastTurn } from './economyLast.ts';
import { units } from './economyUnits.ts';
import { workers } from './economyWorkers.ts';
import { workshops } from './economyWorkshops.ts';
import type { Party } from './party.ts';

export interface EconomyScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

interface Section {
  readonly name: string;
  readonly cards: (scene: Scene) => HTMLElement[];
  /** Короткая подсказка рядом с разделами. */
  readonly note?: (scene: Scene) => string;
}
const SECTIONS: readonly Section[] = [
  { name: 'Мастерские', cards: workshops, note: () => 'План держится, пока его не сменить.' },
  { name: 'Рабочие', cards: workers, note: () => 'Новые рабочие встанут к делу со следующего хода.' },
  { name: 'Отряды', cards: units, note: () => 'Новый отряд выйдет рядом со столицей.' },
  { name: 'Армия', cards: army },
  { name: 'Флот', cards: fleet, note: ({ seen, me }) => `Сейчас трюмов ${holdsOf(seen.state.modules[NAVY] as NavyState, me)}` },
];

/** Открытый раздел этой партии лежит в браузере: он переживает и «☰», и перезагрузку. Хранилище закрыто — помнит только экран. */
const KEY = 'imp-economy';
const prefix = ({ world, me }: Party): string => `${world}:${me}:`;
function recallSection(party: Party): number {
  try {
    const kept = localStorage.getItem(KEY) ?? '';
    return Math.max(0, SECTIONS.findIndex(({ name }) => kept === prefix(party) + name));
  } catch {
    return 0;
  }
}
function keepSection(party: Party, name: string): void {
  try {
    localStorage.setItem(KEY, prefix(party) + name);
  } catch { /* не записалось — раздел всё равно открыт */ }
}

export function economyScreen(first: Party, actions: { draft(next: Draft): void }): EconomyScreen {
  let party = first;
  let open = recallSection(first);
  const bar = el('div', { className: 'ebar' });
  const note = el('p', { className: 'enote' });
  const last = lastTurn();
  const cards = el('div');
  const body = el('div', { className: 'ebody' }, cards);
  const tabs = el('div', { className: 'etabs' }, ...SECTIONS.map(({ name }, i) => button(name, () => {
    open = i;
    keepSection(party, name);
    show(party);
    body.scrollTop = 0;
  })));
  const root = el('section', { className: 'pane eco' }, bar, el('div', { className: 'ehead' }, tabs, note, last.root), body);

  function show(now: Party): void {
    party = now;
    const scene: Scene = { seen: seenOf(now), me: now.me, draft: now.draft, set: actions.draft };
    const section = SECTIONS[open]!;
    const shown = section.cards(scene);
    fill(bar, ...stockBar(scene));
    [...tabs.children].forEach((tab, i) => {
      tab.classList.toggle('on', i === open);
      tab.ariaPressed = String(i === open);
    });
    note.textContent = section.note?.(scene) ?? '';
    last.show(now);
    // Люди в рост — картинка выше. Карточек больше двух рядов по пять — ряд становится из шести.
    cards.className = `ecards${section.cards === workers ? ' tall four' : section.cards === units ? ' tall' : shown.length > 10 ? ' six' : ''}`;
    fill(cards, ...shown);
  }

  show(first);
  return { root, show };
}
