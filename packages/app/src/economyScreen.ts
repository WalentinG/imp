// Вкладка «Хозяйство»: склад и разделы. На телефоне разделов пять, от 1000 точек — два: «Производство» и «Найм».
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { laborBar, showStock } from './economyBar.ts';
import { chosen, detail, figures } from './economyHire.ts';
import { GROUPS, type GroupName } from './economyKinds.ts';
import type { Scene } from './economyParts.ts';
import { workers } from './economyWorkers.ts';
import { closedRecipes, workshops, type Opened } from './economyWorkshops.ts';
import type { Party } from './party.ts';

export interface EconomyScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

const HIRE = Object.keys(GROUPS) as GroupName[];
type Section = 'Мастерские' | 'Рабочие' | GroupName;
const SECTIONS: readonly Section[] = ['Мастерские', 'Рабочие', ...HIRE];
const isHire = (section: Section): section is GroupName => section in GROUPS;

/** Открытый раздел и выбранные фигуры этой партии лежат в браузере: они переживают и «Начало», и перезагрузку. Хранилище закрыто — помнит только экран. */
interface Memory {
  section: Section;
  picked: Partial<Record<GroupName, string>>;
}
const KEY = 'imp-economy';
function recallMemory({ world, me }: Party): Memory {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (kept.party === `${world}:${me}` && SECTIONS.includes(kept.section)) return { section: kept.section, picked: kept.picked ?? {} };
  } catch { /* нет записи или она старая — всё с начала */ }
  return { section: 'Мастерские', picked: {} };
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
  const body = el('div');
  const root = el('section', { className: 'eco' }, stock, tabs, body);

  function go(section: Section, of?: string): void {
    memory.section = section;
    if (of && isHire(section)) memory.picked[section] = of;
    opened.row = null;
    keepMemory(party, memory);
    show(party);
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
    const line = (group: GroupName): HTMLElement => figures(scene, group, group === section ? one!.of : null, (of) => go(group, of));
    const one = isHire(section) ? chosen(scene, section, memory.picked[section]) : null;
    const making = (): HTMLElement[] => [el('div', { className: 'list' }, ...workshops(scene, opened, () => show(party)))];

    // Перерисовка не должна уводить клавиатуру с кнопки или ползунка.
    const focus = body.contains(document.activeElement) ? keyOf(document.activeElement!) : null;
    if (mac.matches) {
      fill(tabs, tab('Производство', !one, 'Мастерские'), tab('Найм', !!one, one ? section : 'Отряды'));
      fill(body, ...(one && isHire(section)
        ? [detail(scene, section, one), el('div', { className: 'ranks' }, ...HIRE.map(line))]
        : [el('div', { className: 'making' }, ...making(), closedRecipes(scene)), el('div', { className: 'crew' }, work.root, ...workers(scene))]));
      body.className = one ? 'ebody hire' : 'ebody make';
    } else {
      fill(tabs, ...SECTIONS.map((name) => tab(name, name === section, name)));
      fill(body, ...(one && isHire(section) ? [detail(scene, section, one), line(section)] : section === 'Рабочие' ? workers(scene) : [...making(), work.root, closedRecipes(scene)]));
      body.className = 'ebody';
    }
    if (focus) [...body.querySelectorAll<HTMLElement>('button,input')].find((node) => keyOf(node) === focus)?.focus();
  }
  mac.addEventListener('change', () => root.isConnected && !root.hidden && show(party));

  return { root, show };
}

/** Узнать тот же элемент после перерисовки: имя без числа. */
const keyOf = (node: Element): string => `${node.tagName} ${(node.ariaLabel ?? node.textContent ?? '').replace(/\d+/g, '')}`;
