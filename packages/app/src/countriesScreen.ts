// Экран «Страны» на каркасе: разделы «Договоры» и «Власть» над одной картой-атласом. Флаги — в свитках, выбранная страна и дела с ней — на табличке; на телефоне всё столбиком.
import type { Game } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { atlasView } from './atlasView.ts';
import { ATTITUDES } from './countryColors.ts';
import { diplomacy } from './countryOrders.ts';
import { seenWords } from './countryFacts.ts';
import { countryPanel } from './countryPanel.ts';
import type { Scene } from './countryParts.ts';
import { badge, countryItem, ordersTag, tiesTag } from './countryRolls.ts';
import { attitudeOf, tiesOf } from './countryTies.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { isPc } from './fit.ts';
import type { Party } from './party.ts';
import { powerPage } from './powerPage.ts';
import { shell, type ShellExits, type ShellParts } from './shell.ts';
import { play } from './soundPlayer.ts';
import { heldTowns } from './standing.ts';
import { landColor } from './standingView.ts';
import { realmsOf } from './tribes.ts';
import { powerName } from './words.ts';

export interface CountriesScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}
type Section = 'Договоры' | 'Власть';

export function countriesScreen(first: Party, actions: { draft(next: Draft): void }, exits: ShellExits): CountriesScreen {
  const view = shell('countries sh-premium', exits);
  const atlas = atlasView();
  /** Флаги телефона лентой: один узел, чтобы прокрутка не прыгала. */
  const strip = el('div', { className: 'c-strip' });
  let party = first;
  let section: Section = 'Договоры';
  /** Открытая страна у каждого раздела своя. */
  const open: Record<Section, string> = { Договоры: '', Власть: first.me };
  /** Телефон показывает один Свет: Новый — `true`. */
  let overseas = false;
  /** Карта красит отношения к игроку, а не владельцев. */
  let feelings = false;
  /** Что игрок собрался сделать: `war:страна` или `yield:страна` — кнопка ждёт ответа «Точно?». */
  let asking: string | null = null;
  /** Почему нельзя: ответ на касание бледного действия. */
  let why = '';
  let turn: Game | null = null;
  const again = (): void => show(party);
  const pick = (who: string): void => {
    [open[section], asking, why] = [who, null, ''];
    again();
  };

  function sceneOf(now: Party, tribes: readonly string[]): Scene {
    const { me, draft } = now;
    const seen = seenOf(now);
    const politics = seen.state.modules[POLITICS] as PoliticsState;
    const state = diplomacy(seen);
    return {
      seen, me, draft, state, politics, ties: tiesOf(state, draft, me), events: now.events,
      color: landColor(seen),
      go(who) {
        overseas = tribes.includes(who);
        pick(who);
      },
      set: (next) => (([asking, why] = [null, '']), actions.draft(next)),
      say: (text) => ((why = text), again()),
    };
  }

  function show(now: Party): void {
    if (now.game !== turn) [asking, why] = [null, ''];
    [party, turn] = [now, now.game];
    const seen = seenOf(now);
    const realms = realmsOf(seen);
    const tribes = [...realms.tribes, ...realms.distant, ...realms.colonies.map((c) => c.tribe)];
    const scene = sceneOf(now, tribes);
    const { me, state } = scene;
    const { powers } = seen.state.settings;
    const old = [me, ...playing(seen.board, seen.state.settings, scene.politics).filter((p) => p !== me), ...realms.minors];
    // Открытая страна могла пасть или войти в империю.
    if (![...old, ...tribes].includes(open[section])) open[section] = section === 'Власть' ? me : (realms.minors[0] ?? old[1] ?? me);
    const picked = open[section];
    const pc = isPc();
    const hostOf = (id: string): string => realms.colonies.find((c) => c.tribe === id)?.host ?? id;

    const go = (to: Section) => (): void => {
      if (to !== section) play('page');
      [section, asking, why] = [to, null, ''];
      again();
    };
    const toggle = (names: readonly [string, string], second: boolean, set: (on: boolean) => void): HTMLElement => el('div', { className: 'c-toggle' },
      ...names.map((name, i) => Object.assign(button(name, () => (set(!!i), again()), second === !!i ? 'on' : ''), { ariaPressed: String(second === !!i) })));
    const legend = (): HTMLElement => el('div', { className: 'c-legend' }, ...Object.values(ATTITUDES).map(({ color, word }) => {
      const square = el('i');
      square.style.background = color;
      return el('span', {}, square, word);
    }));

    const dark = !pc && overseas && !tribes.length;
    const map = el('div', { className: 'c-map' }, atlas.root,
      !pc && section === 'Договоры' && feelings && !dark && legend(),
      dark && el('p', { className: 'c-dark' }, el('b', { textContent: 'Новый Свет не открыт' }), 'Пошлите корабль к его берегу'));

    /** Телефон: какой Свет и чем раскрашен — одной строкой над картой. */
    const phoneRow = pc ? null : el('div', { className: 'c-over' }, realms.overseas && toggle(['Старый Свет', 'Новый Свет'], overseas, (on) => (overseas = on)),
      section === 'Договоры' && Object.assign(button('Отношения', () => ((feelings = !feelings), again()), feelings ? 'c-mode on' : 'c-mode'), { ariaPressed: String(feelings) }));

    let parts: Omit<ShellParts, 'title' | 'sections' | 'left' | 'right'>;
    if (section === 'Власть') parts = powerPage(now, phoneRow, map, picked, scene);
    else {
      const panel = countryPanel(scene, picked, realms, { who: asking, ask: (who) => (([asking, why] = [who, '']), again()) });
      const said = why ? el('p', { className: 'c-why', role: 'status', textContent: why.replace(/-(?=\d)/g, '−') }) : null;
      const facts = el('p', { className: 'c-facts', textContent: seenWords(scene, picked) });
      fill(strip, ...(overseas ? tribes : old).map((id) => countryItem(scene, id, picked)));
      parts = pc
        ? { top: el('div', { className: 'c-plate' }, ...panel), topLook: 'plate', leftTag: ordersTag(scene), rightTag: tiesTag(scene, picked),
          page: el('div', { className: 'c-page' }, el('div', { className: 'c-over' }, toggle(['Чья земля', 'Отношения к вам'], feelings, (on) => (feelings = on)), said ?? (feelings ? legend() : facts), realms.overseas && !tribes.length && !said && el('p', { className: 'c-shut', textContent: 'Новый Свет не открыт: пошлите корабль к его берегу' })), map) }
        : { page: el('div', { className: 'c-page' }, phoneRow, map, strip, ...panel, said ?? facts, el('div', { className: 'c-ties' }, ...tiesTag(scene, picked))) };
      parts = { ...parts, help: ['Коснитесь страны на карте или её флага.', 'Под картинкой действия — цена или чего не хватает.', 'Отношения с малой страной дошли до 100 — её можно звать в империю.', 'Война спросит ещё раз.'] };
    }
    const flags = (ids: readonly string[]): HTMLElement[] => ids.map((id) => countryItem(scene, id, picked));
    view.show(now, {
      ...parts,
      title: section,
      sections: [{ name: 'Договоры', sign: 'Страны', on: section === 'Договоры', go: go('Договоры') }, { name: 'Власть', sign: 'capital', on: section === 'Власть', go: go('Власть') }],
      left: flags(old.filter((id) => powers.includes(id))), right: flags(realms.minors),
    });
    // Открытая страна видна в ленте; саму страницу прокручивать нельзя.
    const item = strip.querySelector<HTMLElement>('.on');
    if (item && (item.offsetLeft < strip.offsetLeft + strip.scrollLeft || item.offsetLeft + item.offsetWidth > strip.offsetLeft + strip.scrollLeft + strip.clientWidth)) strip.scrollLeft = item.offsetLeft - strip.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2;

    const byFeeling = feelings && section === 'Договоры';
    atlas.root.hidden = dark;
    atlas.show({
      seen, me, picked, world: pc ? 'both' : overseas ? 'new' : 'old',
      color: byFeeling ? (id) => ATTITUDES[attitudeOf(state, me, hostOf(id), powers.includes(hostOf(id)))].color : scene.color,
      under: (id) => (hostOf(id) === id ? '' : `колония: ${powerName(hostOf(id))}`),
      // Касание карты Света не меняет: у державы земля есть и за морем.
      go: pick,
      ...(section === 'Договоры' ? { badge: (id) => badge(scene, id) } : { towns: heldTowns(seen, me, scene.color) }),
    });
  }

  show(first);
  return { root: view.root, show };
}
