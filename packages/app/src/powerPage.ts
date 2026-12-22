// «Страны», раздел «Власть»: кто ближе к победе — табличка гонки над картой, внизу свой счёт и кто впереди. Вид — power.css.
import type { Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { isPc } from './fit.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import type { Part, ShellParts } from './shell.ts';
import { raceList } from './standingView.ts';
import { standing } from './standing.ts';
import { powerName } from './words.ts';
import { many } from './countryFacts.ts';

/** `row` — выбор Света над картой телефона; `map` — та же карта, что в «Договорах»: на ней города областей держав. */
export function powerPage(party: Party, row: HTMLElement | null, map: HTMLElement, picked: string, { color, go }: Scene): Omit<ShellParts, 'title' | 'sections'> {
  const { needed, powers } = standing(party);
  const mine = powers.find((p) => p.id === party.me)!;
  const top = powers.find((p) => p.state === 'won' || p.state === 'first');
  const left = Math.max(0, needed - mine.held);
  const race = raceList(party, color, picked, go);
  const tag = (pic: Part, n: number | string, one: string, two: string): Part[] => [el('div', { className: 'pw-tag' }, pic, el('b', { textContent: String(n) }), el('span', {}, one, el('br'), two))];
  const pc = isPc();
  return {
    hot: left ? `До победы: ${many(left, ['область', 'области', 'областей'])}` : 'Победа ваша',
    brief: el('b', { textContent: `${mine.held}/${needed}`, title: 'Ваши области и сколько нужно для победы' }),
    help: ['Побеждает тот, кто первым возьмёт нужное число областей Старого Света.', 'Квадрат на карте — одна такая область.', 'Новый Свет в счёт победы не идёт.'],
    ...(pc
      ? { top: el('div', { className: 'pw-plate' }, el('h2', { textContent: `Кто первым возьмёт ${needed} областей Старого Света, тот победил` }), race), topLook: 'plate',
        page: el('div', { className: 'c-page' }, el('div', { className: 'c-over' }, el('p', { className: 'c-facts', textContent: 'Квадрат — одна область. Новый Свет в счёт победы не идёт.' })), map),
        leftTag: tag(icon('town'), mine.held, 'ваших областей', `нужно ${needed}`),
        rightTag: top ? tag(el('img', { className: 'flag', src: `art/flags/${top.id}.svg`, alt: '' }), top.held, top.state === 'won' ? 'победа' : 'впереди', powerName(top.id)) : tag(icon('capital'), Math.max(...powers.map((p) => p.held)), 'впереди сразу', 'несколько держав') }
      : { page: el('div', { className: 'c-page' }, row, map, el('h2', { className: 'pw-title', textContent: `Гонка к ${needed} областям` }), race) }),
  };
}
