// Вкладка «Страны»: карта Старого или Нового Света, под ней или рядом — выбранная страна; на Маке ещё и список стран.
import type { Game } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { mapColor } from './atlas.ts';
import { countriesMap } from './countriesMap.ts';
import { countryColors, minorGreys } from './countryColors.ts';
import { diplomacy } from './countryOrders.ts';
import { countryPanel } from './countryPanel.ts';
import { flag, sign, type Scene } from './countryParts.ts';
import { badgeOf, tiesOf } from './countryTies.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import type { Party } from './party.ts';
import { realmMap, type RealmMap } from './realmShapes.ts';
import { realmsOf } from './tribes.ts';
import { play } from './soundPlayer.ts';
import { powerPage } from './powerPage.ts';
import { shell, type ShellExits } from './shell.ts';
import { powerName } from './words.ts';

export interface CountriesScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

export function countriesScreen(first: Party, actions: { draft(next: Draft): void }, exits: ShellExits): CountriesScreen {
  const view = shell('countries-screen', exits);
  let party = first;
  let section: 'Договоры' | 'Власть' = 'Договоры';
  const sheet = el('div', { className: 'countries' });
  let overseas = false;
  /** Кто открыт в каждом Свете. */
  const picked = { old: first.me, new: '' };
  /** Что игрок собрался сделать: `war:страна` или `yield:страна` — кнопка ждёт ответа «Точно?». */
  let asking: string | null = null;
  let turn: Game | null = null;
  /** Контуры на этот ход: черновик их не меняет. */
  let maps: { old?: RealmMap | null; new?: RealmMap | null } = {};

  /** Раздел: «Договоры» — здесь, «Власть» — powerPage.ts. */
  function show(now: Party): void {
    party = now;
    const go = (to: typeof section) => (): void => {
      if (to !== section) play('page');
      section = to;
      show(party);
    };
    if (section === 'Договоры') deals(now);
    view.show(now, {
      title: section,
      sections: [{ name: 'Договоры', sign: 'Страны', on: section === 'Договоры', go: go('Договоры') }, { name: 'Власть', sign: 'capital', on: section === 'Власть', go: go('Власть') }],
      ...(section === 'Власть' ? powerPage(now) : { page: sheet, help: ['Коснитесь страны на карте или её флага.', 'Под картинкой действия — его цена или чего не хватает.', 'Война спросит ещё раз.'] }),
    });
  }

  function deals(party: Party): void {
    if (party.game !== turn) [asking, maps] = [null, {}];
    turn = party.game;
    const { me, draft } = party;
    const seen = seenOf(party);
    const politics = seen.state.modules[POLITICS] as PoliticsState;
    const state = diplomacy(seen);
    const realms = realmsOf(seen);
    const colors = countryColors(Object.values(politics.owners));
    const grey = minorGreys(seen.state.settings);
    const why = el('p', { className: 'why', ariaLive: 'polite' });
    const again = (): void => show(party);

    const powers = playing(seen.board, seen.state.settings, politics).filter((p) => p !== me);
    const tribes = [...realms.tribes, ...realms.distant, ...realms.colonies.map((c) => c.tribe)];
    const side = overseas ? 'new' : 'old';
    const all = overseas ? tribes : [me, ...powers, ...realms.minors];
    // Открытая страна могла пасть или войти в империю.
    const id = (picked[side] = all.includes(picked[side]) ? picked[side] : (all[0] ?? ''));

    const scene: Scene = {
      seen, me, draft, state, politics, ties: tiesOf(state, draft, me), events: party.events,
      color: (who) => grey.get(who) ?? mapColor(who) ?? colors.get(who) ?? '#8a8f88',
      go(who) {
        overseas = tribes.includes(who);
        picked[overseas ? 'new' : 'old'] = who;
        asking = null;
        again();
      },
      set: (next) => ((asking = null), actions.draft(next)),
      say: (text) => void (why.textContent = text),
    };

    // Новый Свет, пока не открыт, сразу говорит, как его открыть.
    const far = (maps.new ??= realmMap(seen, me, true));
    const world = (name: string, beyond: boolean): HTMLButtonElement => {
      const b = button(name, () => ((overseas = beyond), (asking = null), again()), overseas === beyond ? 'on' : '');
      if (beyond && !far) b.append(el('small', { textContent: 'откроет корабль у его берега' }));
      if (overseas === beyond) b.ariaCurrent = 'true';
      return b;
    };
    const step = (by: 1 | -1): HTMLButtonElement => {
      const b = button('', () => scene.go(all[(all.indexOf(id) + by + all.length) % all.length]!), by < 0 ? 'turn-to back' : 'turn-to');
      b.title = b.ariaLabel = by < 0 ? 'Предыдущая страна' : 'Следующая страна';
      return b;
    };
    const item = (who: string): HTMLButtonElement => {
      const badge = badgeOf(state, me, who);
      const b = el('button', { type: 'button', className: who === id ? 'on' : '', onclick: () => scene.go(who) }, el('span', {}, flag(scene, who), badge && sign(badge)), powerName(who));
      if (who === id) b.ariaCurrent = 'true';
      return b;
    };
    const list = (ids: readonly string[]): HTMLElement | false => ids.length > 0 && el('div', {}, ...ids.map(item));

    const map = (maps[side] ??= realmMap(seen, me, overseas));
    fill(sheet,
      realms.overseas && el('div', { className: 'worlds' }, world('Старый Свет', false), world('Новый Свет', true)),
      map ? countriesMap(scene, map, id) : el('div', { className: 'sea far' }, el('p', {}, el('b', { textContent: 'Новый Свет ещё не открыт' }), 'Отправьте корабль к его берегу — здесь появятся его земли и племена')),
      el('div', { className: 'names' }, ...(overseas ? [list(tribes)] : [list([me, ...powers]), list(realms.minors)])),
      el('article', {}, ...(id ? [...countryPanel(scene, id, realms, { who: asking, ask: (who) => ((asking = who), again()) }), why] : []), id !== '' && all.length > 1 && step(-1), id !== '' && all.length > 1 && step(1)),
    );
  }

  show(first);
  return { root: view.root, show };
}
