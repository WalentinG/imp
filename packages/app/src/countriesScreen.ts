// Вкладка «Страны»: карта Старого или Нового Света, под ней или рядом — выбранная страна; на Маке ещё и список стран.
import type { Game } from '@imp/rules';
import { POLITICS, minorsOnMap, playing, tribesOnMap, type PoliticsState } from '@imp/rules/modules/politics';
import { mapColor } from './atlas.ts';
import { countriesMap } from './countriesMap.ts';
import { countryColors, greys } from './countryColors.ts';
import { diplomacy } from './countryOrders.ts';
import { countryPanel } from './countryPanel.ts';
import { flag, sign, type Scene } from './countryParts.ts';
import { badgeOf, tiesOf } from './countryTies.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import type { Party } from './party.ts';
import { realmMap, type RealmMap } from './realmShapes.ts';
import { realmsOf } from './tribes.ts';
import { powerName } from './words.ts';

export interface CountriesScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

export function countriesScreen(first: Party, actions: { draft(next: Draft): void }): CountriesScreen {
  const root = el('section', { className: 'countries' });
  let overseas = false;
  /** Кто открыт в каждом Свете. */
  const picked = { old: first.me, new: '' };
  /** Кому игрок собрался объявить войну: кнопка ждёт ответа «Точно?». */
  let asking: string | null = null;
  let turn: Game | null = null;
  /** Контуры на этот ход: черновик их не меняет. */
  let maps: { old?: RealmMap | null; new?: RealmMap | null } = {};

  function show(party: Party): void {
    if (party.game !== turn) [asking, maps] = [null, {}];
    turn = party.game;
    const { me, draft } = party;
    const seen = seenOf(party);
    const politics = seen.state.modules[POLITICS] as PoliticsState;
    const state = diplomacy(seen);
    const realms = realmsOf(seen);
    const colors = countryColors(Object.values(politics.owners));
    const far = tribesOnMap(seen.state.settings);
    const grey = greys(minorsOnMap(seen.state.settings).filter((m) => !far.includes(m)));
    const why = el('p', { className: 'why', ariaLive: 'polite' });
    const again = (): void => show(party);

    const powers = playing(seen.board, seen.state.settings, politics).filter((p) => p !== me);
    const tribes = [...realms.tribes, ...realms.distant, ...realms.colonies.map((c) => c.tribe)];
    const side = overseas ? 'new' : 'old';
    const all = overseas ? tribes : [me, ...powers, ...realms.minors];
    // Открытая страна могла пасть или войти в империю.
    const id = (picked[side] = all.includes(picked[side]) ? picked[side] : (all[0] ?? ''));

    const scene: Scene = {
      seen, me, draft, state, politics, ties: tiesOf(state, draft, me),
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

    const world = (name: string, beyond: boolean): HTMLButtonElement => {
      const b = button(name, () => ((overseas = beyond), (asking = null), again()), overseas === beyond ? 'on' : '');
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
    fill(root,
      realms.overseas && el('div', { className: 'worlds' }, world('Старый Свет', false), world('Новый Свет', true)),
      map ? countriesMap(scene, map, id) : el('div', { className: 'sea' }, el('p', { className: 'soft', textContent: 'Земли открывает корабль у берега' })),
      el('div', { className: 'names' }, ...(overseas ? [list(tribes)] : [list([me, ...powers]), list(realms.minors)])),
      el('article', {}, ...(id ? [...countryPanel(scene, id, realms, { who: asking, ask: (who) => ((asking = who), again()) }), why] : []), id !== '' && all.length > 1 && step(-1), id !== '' && all.length > 1 && step(1)),
    );
  }

  show(first);
  return { root, show };
}
