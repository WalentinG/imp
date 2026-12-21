// Шапка карточки своего города: имя, форт, порт с трюмами, что область везёт за ход и сколько освоено.
import type { Game, PowerId } from '@imp/rules';
import type { CellInfo } from './cellInfo.ts';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure } from './economyParts.ts';
import { haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { icon } from './icons.ts';
import { landsOf } from './lands.ts';
import { powerName } from './names.ts';
import { word } from './words.ts';

const chip = (sign: string, text: string, said: string): HTMLElement => el('span', { className: 'tchip', title: said }, icon(sign), text);

export function townHead(seen: Game, me: PowerId, draft: Draft, home: NonNullable<CellInfo['home']>, more: readonly string[] = []): HTMLElement[] {
  const land = landsOf(seen, me).find((l) => l.province === home.province);
  const haul = home.capital ? haulOf(seen, me, haulPlan(seen, draft, me)) : null;
  const carried = (land?.goods ?? []).filter((g) => g.made - g.stuck > 0);
  const chips = el('div', { className: 'tchips' },
    home.fort > 0 && chip('fort', `форт ${home.fort}`, `форт уровня ${home.fort}`),
    (home.port || home.capital) && (haul ? chip('port', `порт · трюмы ${haul.used}/${haul.holds}`, `порт; трюмы: перевозка займёт ${haul.used} из ${haul.holds}`) : chip('port', 'порт', 'порт: товар области едет по воде')));
  const goods = carried.map((g) => {
    const said = `${word('good', g.good)}: ${g.made - g.stuck} за ход`;
    return el('span', { className: 'lg', title: said, role: 'img', ariaLabel: said }, figure('goods', g.good), el('b', { textContent: String(g.made - g.stuck) }));
  });
  const grown = land && land.most > 0 ? el('small', { className: 'tgrow', title: 'сумма уровней клеток с товаром против их предела' }, `освоено ${land.level}/${land.most}`) : null;
  return [
    el('div', { className: 'thead' }, icon(home.capital ? 'capital' : 'town'), el('div', {}, el('h3', { textContent: home.name }), el('small', { textContent: [home.capital ? 'столица' : 'город', powerName(me), ...more].join(' · ') }))),
    chips,
    el('div', { className: 'tcarry' }, el('small', { textContent: 'везёт за ход' }), ...(goods.length ? goods : [el('small', { textContent: 'ничего' })]), grown),
  ];
}
