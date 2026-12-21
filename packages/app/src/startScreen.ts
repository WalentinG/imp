// Экран «Начало»: «Продолжить» наверху, номер мира, карта стран, шесть флагов и паспорт выбранной страны.
import type { PowerId } from '@imp/rules';
import { mapColor } from './atlas.ts';
import { countriesMap } from './countriesMap.ts';
import { countryColors, minorGreys } from './countryColors.ts';
import { diplomacy } from './countryOrders.ts';
import { flag, type Scene } from './countryParts.ts';
import { button, el, fill } from './dom.ts';
import { seenOf } from './draft.ts';
import { endingOf } from './ending.ts';
import { powerName } from './names.ts';
import { begin, findWorld, knownWorld, politics, type Found, type Party } from './party.ts';
import { realmMap } from './realmShapes.ts';
import { accusative, startCountry } from './startCountry.ts';

export interface StartActions {
  /** Сохранённая партия или причина, по которой она не открылась. */
  readonly saved: { party: Party } | { error: string } | null;
  resume(party: Party): void;
  start(found: Found, me: PowerId): void;
}

export function startScreen(actions: StartActions, number = 1): HTMLElement {
  const book = el('section', { className: 'eco book start' });
  const { saved } = actions;
  const old = saved && 'party' in saved ? saved.party : null;
  /** Запись жива: новая партия её сотрёт, поэтому кнопка сперва переспросит. */
  const guarded = !!old && !endingOf(old);
  let chosen: PowerId | null = old?.me ?? null;

  const flagOf = (id: string): HTMLElement => el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' });
  const head = el('div', { className: 'opening' },
    el('h1', { textContent: 'Империализм' }),
    // Оконченная партия открывается на итоге, но главной кнопкой уже не стоит.
    old && el('button', { type: 'button', className: guarded ? 'resume' : 'resume over', onclick: () => actions.resume(old) },
      flagOf(old.me), el('span', {}, el('b', { textContent: 'Продолжить' }), el('small', { textContent: guarded ? `${powerName(old.me)} · ${old.game.state.year} год · ход ${old.game.state.turn}` : `${powerName(old.me)}, партия окончена` }))),
    saved && 'error' in saved && el('p', { className: 'bad', textContent: `Сохранённая партия не открывается: ${saved.error}. Начните новую.` }));

  const steps = (n: number, less: () => void, more: () => void, idle = false): HTMLElement => {
    const step = (text: string, label: string, go: () => void, off: boolean): HTMLButtonElement => Object.assign(button(text, go, 'step'), { ariaLabel: label, title: label, disabled: off });
    const lucky = (): void => show(1 + Math.floor(Math.random() * 999));
    return el('div', { className: 'acts' }, step('−', 'Предыдущий мир', less, idle || n <= 1), el('b', { textContent: `Мир ${n}` }), step('+', 'Следующий мир', more, idle),
      Object.assign(button('Случайный мир', lucky, 'lucky'), { disabled: idle }),
      el('small', { className: 'soft far', textContent: 'Новый Свет — за океаном, на карте не виден' }));
  };

  // Мир считается долго (на телефоне — секунды): сперва показать, что идёт работа, потом считать. Посчитанный — сразу.
  const show = (asked: number): void => {
    const found = knownWorld(asked);
    if (found) return choose(asked, found);
    const none = (): void => {};
    fill(book, head, el('div', { className: 'left' }, steps(asked, none, none, true), el('div', { className: 'sea' }, el('p', { className: 'soft', textContent: `Готовлю мир ${asked}…` }))), el('div', { className: 'right' }));
    setTimeout(() => book.isConnected && choose(asked, findWorld(asked)), 50);
  };

  const choose = (asked: number, found: Found): void => {
    const { powers } = found.made.options;
    const first = begin(found, powers[0]!);
    const seen = seenOf(first);
    const held = politics(seen);
    const colors = countryColors(Object.values(held.owners));
    const grey = minorGreys(seen.state.settings);
    const map = realmMap(seen, first.me, false)!;

    const draw = (sure = false): void => {
      const me = chosen && powers.includes(chosen) ? chosen : powers[0]!;
      const pick = (id: string): void => {
        if (!powers.includes(id)) return;
        chosen = id;
        draw();
      };
      const scene: Scene = { seen, me, draft: [], state: diplomacy(seen), politics: held, ties: [], color: (who) => mapColor(who) ?? (powers.includes(who) ? colors : grey).get(who) ?? '#8a8f88', go: pick, set() {}, say() {} };
      const item = (id: PowerId): HTMLButtonElement => {
        const b = el('button', { type: 'button', className: id === me ? 'on' : '', title: powerName(id), ariaLabel: powerName(id), onclick: () => pick(id) }, flag(scene, id), el('span', { textContent: powerName(id) }));
        b.ariaPressed = String(id === me);
        return b;
      };
      fill(book, head,
        el('div', { className: 'left' },
          steps(found.number, () => show(Math.max(1, asked - 1)), () => show(found.number + 1)),
          found.number !== asked && el('p', { className: 'soft', textContent: `Мир ${asked} не получился, взят следующий.` }),
          countriesMap(scene, map, me),
          el('div', { className: 'flags' }, ...powers.map(item))),
        el('div', { className: 'right' }, ...startCountry(scene, first.game, found, me),
          sure ? button(`Стереть запись и начать за ${accusative(powerName(me))}?`, () => actions.start(found, me), 'begin danger') : button(`Новая партия за ${accusative(powerName(me))}`, () => (guarded ? draw(true) : actions.start(found, me)), guarded ? 'begin' : 'begin main')));
    };
    draw();
  };
  show(number);
  return el('main', { className: 'game' }, book);
}
