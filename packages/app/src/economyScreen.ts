// Вкладка «Хозяйство»: склад и разделы. На телефоне разделов пять, от 1000 точек — два: «Производство» и «Найм», а в «Найме» — свои четыре.
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { laborBar, showStock } from './economyBar.ts';
import { recruits, workers } from './economyHire.ts';
import { GROUPS, type GroupName } from './economyKinds.ts';
import type { Scene } from './economyParts.ts';
import { workshops, type Opened } from './economyWorkshops.ts';
import type { Party } from './party.ts';

export interface EconomyScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

type Hire = 'Рабочие' | GroupName;
type Section = 'Мастерские' | Hire;
const HIRE: readonly Hire[] = ['Рабочие', ...(Object.keys(GROUPS) as GroupName[])];
const SECTIONS: readonly Section[] = ['Мастерские', ...HIRE];

/** Открытый раздел этой партии лежит в браузере: он переживает и «Начало», и перезагрузку. Хранилище закрыто — помнит только экран. */
interface Memory {
  section: Section;
}
const KEY = 'imp-economy';
function recallMemory({ world, me }: Party): Memory {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (kept.party === `${world}:${me}` && SECTIONS.includes(kept.section)) return { section: kept.section };
  } catch { /* нет записи или она старая — всё с начала */ }
  return { section: 'Мастерские' };
}
function keepMemory({ world, me }: Party, memory: Memory): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ party: `${world}:${me}`, ...memory }));
  } catch { /* не записалось — на экране всё равно открыто */ }
}

export function economyScreen(first: Party, actions: { draft(next: Draft): void }): EconomyScreen {
  let party = first;
  const memory = recallMemory(first);
  const opened: Opened = { row: null };
  const mac = matchMedia('(min-width:1000px)');
  const stock = el('div', { className: 'stock' });
  const work = laborBar();
  const tabs = el('div', { className: 'etabs' });
  const kinds = el('div', { className: 'etabs kinds' });
  const body = el('div');
  const root = el('section', { className: 'eco' }, stock, tabs, kinds, body);

  function go(section: Section): void {
    memory.section = section;
    opened.row = null;
    keepMemory(party, memory);
    show(party);
    body.scrollTop = 0;
  }

  function tab(name: string, on: boolean, to: Section): HTMLElement {
    const b = button(name, () => go(to), on ? 'on' : '');
    b.ariaPressed = String(on);
    return b;
  }

  function show(now: Party): void {
    party = now;
    const { section } = memory;
    const scene: Scene = {
      seen: seenOf(now), me: now.me, draft: now.draft, set: actions.draft,
      preview: (next) => (showStock(stock, scene, next), work.show(scene, next)),
    };
    scene.preview(now.draft);
    const making = section === 'Мастерские';

    // Перерисовка не должна уводить клавиатуру с кнопки или ползунка.
    const focus = body.contains(document.activeElement) ? keyOf(document.activeElement!) : null;
    const own = (names: readonly Section[]): HTMLElement[] => names.map((name) => tab(name, name === section, name));
    fill(tabs, ...(mac.matches ? [tab('Производство', making, 'Мастерские'), tab('Найм', !making, making ? 'Рабочие' : section)] : own(SECTIONS)));
    fill(kinds, ...own(HIRE));
    kinds.hidden = making || !mac.matches;
    fill(body, ...(section === 'Мастерские' ? [work.root, workshops(scene, opened, () => show(party))] : [section === 'Рабочие' ? workers(scene) : recruits(scene, section)]));
    body.className = making ? 'ebody make' : 'ebody';
    if (focus) [...body.querySelectorAll<HTMLElement>('button,input')].find((node) => keyOf(node) === focus)?.focus();
  }
  mac.addEventListener('change', () => root.isConnected && !root.hidden && show(party));

  return { root, show };
}

/** Узнать тот же элемент после перерисовки: имя без числа. */
const keyOf = (node: Element): string => `${node.tagName} ${(node.ariaLabel ?? node.textContent ?? '').replace(/\d+/g, '')}`;
