// «Страны», раздел «Власть»: кто ближе к победе — табличка гонки над картой. Вид — power.css.
import type { Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { isPc } from './fit.ts';
import type { Party } from './party.ts';
import type { ShellParts } from './shell.ts';
import { raceList } from './standingView.ts';
import { standing } from './standing.ts';
import { powerName } from './words.ts';
import { many } from './countryFacts.ts';

/** `row` — выбор Света над картой телефона; `map` — та же карта, что в «Договорах»: на ней города областей держав. */
export function powerPage(party: Party, row: HTMLElement | null, map: HTMLElement, picked: string, { color, go }: Scene): Omit<ShellParts, 'title' | 'sections'> {
  const { needed, powers } = standing(party);
  const mine = powers.find((p) => p.id === party.me)!;
  const left = Math.max(0, needed - mine.held);
  const race = raceList(party, color, picked, go);
  const pc = isPc();
  return {
    hot: left ? `До победы: ${many(left, ['область', 'области', 'областей'])}` : 'Победа ваша',
    brief: el('b', { textContent: `${mine.held}/${needed}`, title: 'Ваши области и сколько нужно для победы' }),
    help: ['Побеждает тот, кто первым возьмёт нужное число областей Старого Света.', 'Квадрат на карте — одна такая область.', 'Новый Свет в счёт победы не идёт.'],
    ...(pc
      ? { top: el('div', { className: 'pw-plate' }, el('h2', { textContent: `Кто первым возьмёт ${needed} областей Старого Света, тот победил · у вас ${mine.held}` }), race), topLook: 'plate',
        page: el('div', { className: 'c-page' }, map) }
      : { page: el('div', { className: 'c-page' }, row, map, el('h2', { className: 'pw-title', textContent: `Гонка к ${needed} областям` }), race) }),
  };
}
