// Экран «Страны», как в оригинале: шесть режимов знаками на ленте, под ними табличка режима, ниже — карта во весь лист. Страну выбирают касанием карты; сперва выбрана своя.
import type { Game } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { atlasView } from './atlasView.ts';
import { ATTITUDES } from './countryColors.ts';
import { modePanel, type Mode } from './countryModes.ts';
import { cleared, diplomacy, struck } from './countryOrders.ts';
import { countryCursor, loadCursor } from './countryCursor.ts';
import { TOOLS, idleWhy, inOrder, orderOf, verdictOf, type Tool } from './countryTools.ts';
import { sign, type Scene } from './countryParts.ts';
import { badge, linkBadge, paidBadge, worldTies } from './countryRolls.ts';
import { amongKnown, feelingOf, tiesOf } from './countryTies.ts';
import { button, el } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { isPc } from './fit.ts';
import { mightPage } from './mightPage.ts';
import type { Party } from './party.ts';
import { powerPage } from './powerPage.ts';
import { shell, type Section, type ShellExits, type ShellParts } from './shell.ts';
import { play } from './soundPlayer.ts';
import { heldTowns } from './standing.ts';
import { landColor } from './standingView.ts';
import { realmsOf, type Realms } from './tribes.ts';
import { powerName } from './words.ts';

export interface CountriesScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

const MODES: readonly (readonly [Mode | 'Власть' | 'Сила', () => Section['sign']])[] = [
  ['Сведения', () => el('i', { className: 'c-i', textContent: 'i' })], ['Отношения', () => sign('ally')], ['Договоры', () => sign('pact')], ['Подкуп', () => sign('aid')], ['Власть', () => 'capital'], ['Сила', () => 'arm:heavyCavalry'],
];
const HELP: Readonly<Record<Mode, readonly string[]>> = {
  Сведения: ['Карта показывает, чья земля.', 'Коснитесь страны — увидите, что о ней известно.'],
  Отношения: ['Коснитесь любой страны: карта покажет, с кем она воюет и дружит.', 'Внизу — все войны и союзы света.'],
  Договоры: ['Выберите дело, потом коснитесь страны на карте. Бледное имя — делу не подходит.', 'Второе касание страны снимает приказ до конца хода.', 'Отношения с малой страной дошли до 100 — её можно звать в империю.'],
  Подкуп: ['Деньги каждый ход поднимают отношения с малой страной.', 'Точка на шкале — самый близкий соперник.'],
};

export function countriesScreen(first: Party, actions: { draft(next: Draft): void }, exits: ShellExits): CountriesScreen {
  const view = shell('countries sh-premium', exits);
  const atlas = atlasView();
  let party = first;
  let mode: Mode | 'Власть' | 'Сила' = 'Отношения';
  /** Открытая страна — одна на все режимы. */
  let picked: string = first.me;
  /** Телефон показывает один Свет: Новый — `true`. */
  let overseas = false;
  /** Дело в руке в «Договорах»: касание страны отдаёт приказ. */
  let tool: Tool | null = null;
  /** Страна, в чью империю игрок собрался уйти: ждём второго касания. */
  let asking: string | null = null;
  /** Почему нельзя: ответ на касание бледного действия. */
  let why = '';
  let turn: Game | null = null;
  const again = (): void => show(party);
  const might = mightPage(again);
  const pick = (who: string): void => {
    [picked, asking, why] = [who, null, ''];
    again();
  };

  /** Взять дело в руку или положить. */
  const take = (next: Tool | null): void => {
    [tool, asking, why] = [next, null, ''];
    if (next) loadCursor(TOOLS[next].sign, again);
    again();
  };
  /** Касание страны на карте: с делом в руке — приказ или его отмена, с пустой — открыть её. */
  const touch = (scene: Scene, realms: Realms, who: string): void => {
    if (!tool) return pick(who);
    const verdict = verdictOf(scene, realms, tool, who);
    const on = inOrder(scene, tool, who);
    picked = who;
    if (!on && !verdict.ok) [asking, why] = [null, verdict.reason];
    // Уход в чужую империю кончает игру: переспросить.
    else if (!on && tool === 'yield' && asking !== who) [asking, why] = [who, 'Отдать страну? Коснитесь ещё раз'];
    else return scene.set(struck(scene.draft, scene.me, orderOf(scene, tool, who), who));
    again();
  };

  function sceneOf(now: Party, minors: readonly string[], tribes: readonly string[]): Scene {
    const { me, draft } = now;
    const seen = seenOf(now);
    const state = amongKnown(diplomacy(seen), [...seen.state.settings.powers, ...minors, ...tribes]);
    return {
      seen, me, draft, state, politics: seen.state.modules[POLITICS] as PoliticsState, ties: tiesOf(state, draft, me), events: now.events,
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
    if (now.game !== turn) [tool, asking, why] = [null, null, ''];
    [party, turn] = [now, now.game];
    const seen = seenOf(now);
    const realms = realmsOf(seen);
    const tribes = [...realms.tribes, ...realms.distant, ...realms.colonies.map((c) => c.tribe)];
    const scene = sceneOf(now, realms.minors, tribes);
    const { me, state } = scene;
    const { powers } = seen.state.settings;
    // Открытая страна могла пасть или войти в империю.
    if (![...playing(seen.board, seen.state.settings, scene.politics), ...realms.minors, ...tribes].includes(picked)) picked = me;
    const pc = isPc();
    const hostOf = (id: string): string => realms.colonies.find((c) => c.tribe === id)?.host ?? id;
    /** Чьи отношения на карте: в «Отношениях» — открытой страны, в делах — свои. */
    const eye = mode === 'Отношения' ? hostOf(picked) : me;
    const feelings = mode !== 'Сведения' && mode !== 'Власть' && mode !== 'Сила';

    const dark = !pc && overseas && !tribes.length;
    const legend = feelings && !dark && el('div', { className: 'c-legend' }, ...Object.values(ATTITUDES).map(({ color, word }) => {
      const square = el('i');
      square.style.background = color;
      return el('span', {}, square, word === ATTITUDES.me.word && eye !== me ? powerName(eye) : word);
    }));
    if (tool && idleWhy(scene, realms, tool)) tool = null;
    const held = tool;
    // У телефона курсора нет: что в руке, говорит строка над картой.
    const hint = !pc && held && !why && el('p', { className: 'c-why hint', textContent: `${TOOLS[held].label}: коснитесь страны` });
    const map = el('div', { className: 'c-map' }, atlas.root, !pc && legend, hint,
      why && el('p', { className: 'c-why', role: 'status', textContent: why.replace(/-(?=\d)/g, '−') }),
      dark && el('p', { className: 'c-dark' }, el('b', { textContent: 'Новый Свет не открыт' }), 'Пошлите корабль к его берегу'));
    const row = !pc && realms.overseas ? el('div', { className: 'c-over' }, el('div', { className: 'c-toggle' }, ...['Старый Свет', 'Новый Свет'].map((name, i) =>
      Object.assign(button(name, () => ((overseas = !!i), again()), overseas === !!i ? 'on' : ''), { ariaPressed: String(overseas === !!i) })))) : null;

    let parts: Omit<ShellParts, 'title' | 'sections'>;
    if (mode === 'Власть') parts = powerPage(now, row, map, picked, scene);
    else if (mode === 'Сила') parts = might.parts(now, scene.color);
    else {
      const panel = el('div', { className: 'c-plate' }, ...modePanel(mode, scene, picked, realms, { tool: held, take }));
      const world = mode === 'Отношения' && worldTies(scene, picked);
      parts = { help: HELP[mode], ...(pc ? { top: panel, topLook: 'plate', page: el('div', { className: 'c-page' }, map, world, legend) } : { page: el('div', { className: 'c-page' }, row, map, world, panel) }) };
    }
    view.root.classList.toggle('mt', mode === 'Сила');
    view.show(now, {
      ...parts,
      title: mode,
      sections: MODES.map(([name, face]) => ({ name, sign: face(), on: name === mode, go() {
        if (name !== mode) play('page');
        [mode, tool, asking, why] = [name, null, null, ''];
        again();
      } })),
    });

    if (mode === 'Сила') return; // карты на этом листе нет
    atlas.root.hidden = dark;
    atlas.show({
      seen, me, picked, world: pc ? 'both' : overseas ? 'new' : 'old',
      color: feelings ? (id) => ATTITUDES[feelingOf(state, scene.ties, powers, eye, hostOf(id))].color : scene.color,
      under: (id) => (hostOf(id) === id ? '' : `колония: ${powerName(hostOf(id))}`),
      // Касание карты Света не меняет: у державы земля есть и за морем.
      go: (who) => touch(scene, realms, who),
      ...(held && {
        faded: (id: string) => !inOrder(scene, held, id) && !verdictOf(scene, realms, held, id).ok,
        aim: (id: string | null) => countryCursor(TOOLS[held].sign, !!id && !inOrder(scene, held, id) && !verdictOf(scene, realms, held, id).ok),
      }),
      // С пустой рукой приказ снимает касание его знака, как в оригинале; с делом знак — та же страна.
      ...(mode === 'Договоры' && !held && { lift: (id: string) => scene.set(cleared(scene.draft, me, id)) }),
      ...(mode === 'Власть' ? { towns: heldTowns(seen, me, scene.color) } : mode !== 'Сведения' && { badge: (id: string) => (mode === 'Отношения' ? linkBadge(scene, eye, id) : mode === 'Подкуп' ? paidBadge(scene, id) : badge(scene, id)) }),
    });
  }

  show(first);
  return { root: view.root, show };
}
