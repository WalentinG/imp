// Экран «Страны» на каркасе: разделы «Договоры» и «Власть» над одной картой-атласом. Флаги — в свитках, выбранная страна и дела с ней — на табличке; на телефоне всё столбиком.
import type { Game } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { atlasView } from './atlasView.ts';
import { ATTITUDES, TREATIES } from './countryColors.ts';
import { diplomacy } from './countryOrders.ts';
import { seenWords } from './countryFacts.ts';
import { countryPanel } from './countryPanel.ts';
import type { Scene } from './countryParts.ts';
import { badge, countryItem, treatyBadge, worldTies } from './countryRolls.ts';
import { attitudeOf, tiesOf, treatyOf } from './countryTies.ts';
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
/** Чем раскрашена карта «Договоров»: владельцы, войны и союзы открытой страны, отношения к игроку. */
type Paint = 'land' | 'treaty' | 'feelings';
const PAINTS: readonly (readonly [Paint, string])[] = [['land', 'Чья земля'], ['treaty', 'Войны и союзы'], ['feelings', 'Отношения к вам']];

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
  let paint: Paint = 'land';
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
    const toggle = (names: readonly string[], on: number, set: (i: number) => void): HTMLElement => el('div', { className: 'c-toggle' },
      ...names.map((name, i) => Object.assign(button(name, () => (set(i), again()), on === i ? 'on' : ''), { ariaPressed: String(on === i) })));
    const legend = (): HTMLElement => el('div', { className: 'c-legend' }, ...Object.values(paint === 'treaty' ? { ...TREATIES, self: { ...TREATIES.self, word: powerName(picked) } } : ATTITUDES).map(({ color, word }) => {
      const square = el('i');
      square.style.background = color;
      return el('span', {}, square, word);
    }));

    const dark = !pc && overseas && !tribes.length;
    const map = el('div', { className: 'c-map' }, atlas.root,
      !pc && section === 'Договоры' && paint !== 'land' && !dark && legend(),
      dark && el('p', { className: 'c-dark' }, el('b', { textContent: 'Новый Свет не открыт' }), 'Пошлите корабль к его берегу'));

    /** Телефон: какой Свет и чем раскрашен — одной строкой над картой. */
    const phoneRow = pc ? null : el('div', { className: 'c-over' }, realms.overseas && toggle(section === 'Договоры' ? ['Старый', 'Новый'] : ['Старый Свет', 'Новый Свет'], Number(overseas), (i) => (overseas = !!i)),
      ...(section === 'Договоры' ? ([['treaty', 'Войны'], ['feelings', 'Отношения']] as const).map(([to, name]) => Object.assign(button(name, () => ((paint = paint === to ? 'land' : to), again()), paint === to ? 'c-mode on' : 'c-mode'), { ariaPressed: String(paint === to) })) : []));

    let parts: Omit<ShellParts, 'title' | 'sections' | 'left' | 'right'>;
    if (section === 'Власть') parts = powerPage(now, phoneRow, map, picked, scene);
    else {
      const panel = countryPanel(scene, picked, realms, { who: asking, ask: (who) => (([asking, why] = [who, '']), again()) });
      const said = why ? el('p', { className: 'c-why', role: 'status', textContent: why.replace(/-(?=\d)/g, '−') }) : null;
      const facts = el('p', { className: 'c-facts', textContent: seenWords(scene, picked) });
      const world = worldTies(scene, picked, (id) => ((paint = 'treaty'), scene.go(id)));
      fill(strip, ...(overseas ? tribes : old).map((id) => countryItem(scene, id, picked)));
      parts = pc
        ? { top: el('div', { className: 'c-plate' }, ...panel), topLook: 'plate',
          page: el('div', { className: 'c-page' }, el('div', { className: 'c-over' }, toggle(PAINTS.map(([, name]) => name), PAINTS.findIndex(([id]) => id === paint), (i) => (paint = PAINTS[i]![0])), said ?? (paint === 'land' ? facts : legend()), paint === 'land' && realms.overseas && !tribes.length && !said && el('p', { className: 'c-shut', textContent: 'Новый Свет не открыт: пошлите корабль к его берегу' })), map, world) }
        : { page: el('div', { className: 'c-page' }, phoneRow, map, strip, ...panel, said ?? facts, world) };
      parts = { ...parts, help: ['Коснитесь страны на карте или её флага.', 'Под картой — кто с кем воюет и в союзе. «Войны и союзы» красит карту договорами открытой страны.', 'Под картинкой действия — цена или чего не хватает.', 'Отношения с малой страной дошли до 100 — её можно звать в империю.', 'Война спросит ещё раз.'] };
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

    const by = section === 'Договоры' ? paint : 'land';
    atlas.root.hidden = dark;
    atlas.show({
      seen, me, picked, world: pc ? 'both' : overseas ? 'new' : 'old',
      color: by === 'treaty' ? (id) => TREATIES[treatyOf(state, scene.ties, hostOf(picked), hostOf(id))].color : by === 'feelings' ? (id) => ATTITUDES[attitudeOf(state, me, hostOf(id), powers.includes(hostOf(id)))].color : scene.color,
      under: (id) => (hostOf(id) === id ? '' : `колония: ${powerName(hostOf(id))}`),
      // Касание карты Света не меняет: у державы земля есть и за морем.
      go: pick,
      ...(section === 'Договоры' ? { badge: (id) => (by === 'treaty' ? treatyBadge(scene, hostOf(picked), id) : badge(scene, id)) } : { towns: heldTowns(seen, me, scene.color) }),
    });
  }

  show(first);
  return { root: view.root, show };
}
