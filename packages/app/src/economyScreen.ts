// Вкладка «Хозяйство»: склад, разделы с иконками и поля — слева рабочие и труд, справа еда. На телефоне разделов пять, от 1000 точек — два: «Производство» и «Найм», а в «Найме» — свои четыре.
import { play } from './soundPlayer.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { showStock, type Land } from './economyBar.ts';
import { workers } from './economyHire.ts';
import { GROUPS, type GroupName } from './economyKinds.ts';
import { figure, type Scene } from './economyParts.ts';
import { provisions, workforce } from './economySides.ts';
import { hall, type Chosen } from './economyStage.ts';
import { workshops } from './economyWorkshops.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { quickSale } from './quickSale.ts';
import { saleChip } from './saleButtons.ts';
import { arrived, workerFor, type Worker } from './supply.ts';

export interface EconomyScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
  /** Следующий показ — с «Производством». */
  make(): void;
  /** Следующий показ — с разделом «Найма»: армия, флот или отряды. */
  hire(section: 'Армия' | 'Флот' | 'Отряды'): void;
}

type Hire = 'Рабочие' | GroupName;
type Section = 'Мастерские' | Hire;
const HIRE: readonly Hire[] = ['Рабочие', ...(Object.keys(GROUPS) as GroupName[])];
const SECTIONS: readonly Section[] = ['Мастерские', ...HIRE];
/** Иконка раздела: что в нём делают. */
const PICTURE: Record<Section | 'Найм', () => HTMLElement | null> = {
  Мастерские: () => icon('Хозяйство'), Найм: () => icon('arm:heavyInfantry'),
  Рабочие: () => figure('workers', 'peasant'), Отряды: () => icon('builder'), Армия: () => icon('arm:lineInfantry'), Флот: () => icon('ship:battle'),
};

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

export function economyScreen(first: Party, actions: { draft(next: Draft): void; market(): void; land(worker: Worker): void; food(): void; haul(): void }): EconomyScreen {
  let party = first;
  const memory = recallMemory(first);
  const chosen: Chosen = {};
  const mac = matchMedia('(min-width:1000px)');
  const stock = el('div', { className: 'stock' });
  const work = workforce();
  const food = el('div', { className: 'sidebox' });
  const tabs = el('div', { className: 'etabs' });
  const kinds = el('div', { className: 'etabs kinds' });
  const body = el('div');
  const root = el('section', { className: 'eco' }, stock, tabs, kinds, work.root, body, food);

  function go(section: Section): void {
    // Раздел звучит своим делом: мастерские — завод, вход в «Найм» и армия — марш, флот — волны, рабочие и отряды — шаги.
    const from = memory.section;
    if (section !== from) play(section === 'Мастерские' ? 'factory' : section === 'Армия' || from === 'Мастерские' ? 'army' : section === 'Флот' ? 'waves' : 'steps');
    memory.section = section;
    keepMemory(party, memory);
    show(party);
    body.scrollTop = 0;
  }

  function tab(name: string, on: boolean, to: Section, picture: Section | 'Найм' = to): HTMLElement {
    const b = button('', () => go(to), on ? 'on' : '');
    b.append(el('span', { className: 'tpic' }, PICTURE[picture]()), el('span', { textContent: name === 'Мастерские' ? 'Производство' : name }));
    b.ariaPressed = String(on);
    return b;
  }

  function show(now: Party): void {
    party = now;
    const { section } = memory;
    const land: Land = { worker: (good) => workerFor(scene.seen, now.me, good), came: arrived(now.events, now.me), go: (good) => { const who = land.worker(good); if (who) actions.land(who); } };
    const scene: Scene = {
      seen: seenOf(now), me: now.me, draft: now.draft, set: actions.draft,
      preview: (next) => (showStock(stock, scene, next, saleChip(quickSale(scene.seen, next, now.me).total, actions.market), land), work.show(scene, next)),
    };
    work.dead(now.events, now.me);
    scene.preview(now.draft);
    fill(food, provisions(scene, now.events, { food: actions.food, haul: actions.haul }));
    const making = section === 'Мастерские';

    // Перерисовка не должна уводить клавиатуру с кнопки или ползунка.
    const focus = body.contains(document.activeElement) ? keyOf(document.activeElement!) : null;
    const own = (names: readonly Section[]): HTMLElement[] => names.map((name) => tab(name, name === section, name));
    fill(tabs, ...(mac.matches ? [tab('Производство', making, 'Мастерские'), tab('Найм', !making, making ? 'Рабочие' : section, 'Найм')] : own(SECTIONS)));
    fill(kinds, ...own(HIRE));
    kinds.hidden = making || !mac.matches;
    fill(body, section === 'Мастерские' ? workshops(scene) : section === 'Рабочие' ? workers(scene) : hall(scene, section, chosen, () => show(party)));
    body.className = making ? 'ebody make' : section === 'Рабочие' ? 'ebody' : 'ebody halls';
    if (focus) [...body.querySelectorAll<HTMLElement>('button,input')].find((node) => keyOf(node) === focus)?.focus();
  }
  mac.addEventListener('change', () => root.isConnected && !root.hidden && show(party));

  /** Следующий показ — с «Производством»: туда ведёт отряд, которому не хватает материалов. */
  const make = (): void => ((memory.section = 'Мастерские'), keepMemory(party, memory));
  const hire = (section: 'Армия' | 'Флот' | 'Отряды'): void => ((memory.section = section), keepMemory(party, memory));
  return { root, show, make, hire };
}

/** Узнать тот же элемент после перерисовки: имя без числа. */
const keyOf = (node: Element): string => `${node.tagName} ${(node.ariaLabel ?? node.textContent ?? '').replace(/\d+/g, '')}`;
