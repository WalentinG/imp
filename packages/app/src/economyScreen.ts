// Вкладка «Хозяйство»: пять разделов на ленте. «Завод» рисует plantPage.ts, остальные четыре — hirePage.ts; здесь только выбор раздела, его звук и память.
import { economyFrame, type EconomyActions, type EconomySection as Section } from './economyFrame.ts';
import { hirePage } from './hirePage.ts';
import type { Party } from './party.ts';
import { plantPage } from './plantPage.ts';
import { shell, type ShellExits } from './shell.ts';
import { play } from './soundPlayer.ts';

export interface EconomyScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
  /** Следующий показ — с «Завода». */
  make(): void;
  /** Следующий показ — с раздела найма: казарма, верфь или отряды. */
  hire(section: 'Армия' | 'Флот' | 'Отряды'): void;
}

/** Разделы по порядку на ленте: имя для игрока и знак. */
const SECTIONS: readonly (readonly [id: Section, name: string, sign: string])[] = [
  ['Мастерские', 'Завод', 'Хозяйство'], ['Армия', 'Казарма', 'arm:lineInfantry'], ['Флот', 'Верфь', 'ship:battle'], ['Рабочие', 'Рабочие', 'work'], ['Отряды', 'Отряды', 'builder'],
];

/** Открытый раздел этой партии лежит в браузере: он переживает и «Начало», и перезагрузку. Хранилище закрыто — помнит только экран. */
const KEY = 'imp-economy';
function recallSection({ world, me }: Party): Section {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (kept.party === `${world}:${me}` && SECTIONS.some(([id]) => id === kept.section)) return kept.section;
  } catch { /* нет записи или она старая — всё с начала */ }
  return 'Мастерские';
}
function keepSection({ world, me }: Party, section: Section): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ party: `${world}:${me}`, section }));
  } catch { /* не записалось — на экране всё равно открыто */ }
}

export function economyScreen(first: Party, actions: EconomyActions, exits: ShellExits): EconomyScreen {
  let party = first;
  let section = recallSection(first);
  const view = shell('economy premium sh-premium', exits);
  const frame = economyFrame(actions, go);
  const hiring = hirePage();

  function go(to: Section): void {
    // Раздел звучит своим делом: мастерские — завод, вход в найм и казарма — марш, верфь — волны, рабочие и отряды — шаги.
    if (to !== section) play(to === 'Мастерские' ? 'factory' : to === 'Армия' || section === 'Мастерские' ? 'army' : to === 'Флот' ? 'waves' : 'steps');
    set(to);
    show(party);
  }
  const set = (to: Section): void => ((section = to), keepSection(party, to));

  function show(now: Party): void {
    party = now;
    const title = SECTIONS.find(([id]) => id === section)![1];
    const parts = section === 'Мастерские' ? plantPage(now, frame) : hiring.parts(now, section, title, frame, () => show(party), { make: () => go('Мастерские'), recruit: () => go('Рабочие') });
    view.root.classList.toggle('factory-view', section === 'Мастерские');
    view.show(now, {
      title,
      sections: SECTIONS.map(([id, name, sign]) => ({ name, sign, on: id === section, go: () => go(id) })),
      ...parts,
    });
  }
  /** Раздел просят извне: «Хозяйство» могло быть уже нарисовано с другим, а партия не менялась — перерисовать самим. */
  const turnTo = (to: Section): void => {
    if (to === section) return;
    set(to);
    show(party);
  };
  return { root: view.root, show, make: () => turnTo('Мастерские'), hire: turnTo };
}
