// Что рисуется поверх карты: выбранная клетка, где есть работа, след приказа. Значков здесь нет: что сделает касание, говорит курсор (`aimCursor.ts`), что начато — леса и дорога на самой карте; отряды с приказом двигает карта (`draftBoard`). Строки SVG в координатах клетки 40×40.
import type { Chosen, Foot, Portrait, Spot } from './atlas.ts';
import type { Mark } from './draftMarks.ts';
import { drawHits, type Hit } from './against.ts';
import { drawBattles, type BattleSpot } from './battleMarks.ts';
import { drawMoves } from './moveArrows.ts';
import { drawLandings, drawMoored } from './landingMarks.ts';
import type { Landing } from './landings.ts';
import { around, type Point } from './forceOrders.ts';
import { squareMark } from './mapSquares.ts';
import { PIER, PIT } from './mapThings.ts';

export interface Marks {
  /** Ширина карты по кругу, в клетках; у плоской карты поля нет. */
  readonly round?: number;
  /** Клетка в рамке. */
  readonly picked: string | null;
  /** Выбранный отряд или флот: вместо рамки — его фигура в белой кайме, размер прежний. */
  readonly chosen: Chosen | null;
  /** Клетки, куда можно нажать; сами не обведены — загораются под курсором. `sign` — что там произойдёт, у порта на берегу стоят сваи, `dark` — неоткрытое, его край под тенью обведён; `far` — работа там ничего не даст: под курсором бледнее. */
  readonly hints: readonly { readonly x: number; readonly y: number; readonly sign?: string; readonly dark?: boolean; readonly far?: boolean }[];
  readonly orders: readonly Mark[];
  /** Где исследователь уже искал и ничего нет; найденную руду карта показывает сама. */
  readonly barren?: readonly Point[];
  /** Кто ещё ждёт приказа: их подставки мягко пульсируют золотым. */
  readonly waiting?: readonly Chosen[];
  /** Спящие (Г6): фигура приглушена; касание будит. */
  readonly sleeping?: readonly Chosen[];
  /** Откуда уходит выбранный, если приказ ему уже дан: там серый силуэт. */
  readonly past?: readonly Point[];
  /** Корабли, посланные в темноту: карта рисует их под тенью, поэтому их картинка ещё и поверх неё. */
  readonly sent?: readonly Chosen[];
  /** Зоны моря и области: `goal` — сюда плывёт корабль, заливка и контур; прочие — куда можно приказать, область или зона, каждая своим контуром. */
  readonly zones?: readonly { readonly cells: readonly Point[]; readonly goal?: boolean }[];
  /** Что сделает касание клетки: значки приказов у курсора; пусто — ничего. */
  readonly aim?: (spot: Spot) => readonly string[];
  /** Кто выбран и ждёт приказа — вид отряда, `army`, `fleet`: курсор становится его инструментом. */
  readonly tool?: string | null;
  /** Бои хода с игроком (`battleMarks.ts`): область обведена, посреди неё поле боя; видны в военном режиме. */
  readonly battles?: readonly BattleSpot[];
  /** Прочее против игрока за ход (`against.ts`): война, перехват, морской бой — предмет с флагом врага. */
  readonly hits?: readonly Hit[];
  /** Чужие корабли на якоре для высадки (`landingMarks.ts`). */
  readonly landings?: readonly Landing[];
  /** Свои корабли на высадке: у носа тот же якорь, без флага. */
  readonly moored?: readonly Chosen[];
  /** Военный режим: выбрано своё войско или флот либо нажата своя столица. Только в нём видны шевроны приказов полкам, бои прошлого хода и красная стрела чужой высадки. */
  readonly war?: boolean;
}

/** Тень на закрытых клетках: контур по рядам, `s` — сторона клетки. На карте по кругу (`round`) — сразу с копиями по сторонам, одной линией: иначе виден шов. */
export function veilPath(hidden: readonly string[], s: number, round = 0): string {
  const cells = hidden.map((key) => key.split(',').map(Number) as [number, number]);
  const all = round ? [-round, 0, round].flatMap((by) => cells.map(([x, y]): [number, number] => [x + by, y])) : cells;
  const closed = new Set(all.map(String));
  return all
    .filter(([x, y]) => !closed.has(`${x - 1},${y}`))
    .map(([x, y]) => {
      let end = x + 1;
      while (closed.has(`${end},${y}`)) end++;
      return `M${(x + (y & 1) / 2) * s} ${y * s}h${(end - x) * s}v${s}h${(x - end) * s}z`;
    })
    .join('');
}

/** Что для отметок рисует карта: картинки и контуры клеток. */
export interface Art {
  portrait(at: Chosen, look?: { grow?: number; glow?: boolean }): Portrait | null;
  /** Работающего рисует `workers.ts`, отметки его не трогают. */
  frames(at: Chosen): readonly Portrait[] | null;
  townGlow(x: number, y: number): Portrait | null;
  /** Тончайшая кайма вокруг домиков клетки. */
  houseGlow(x: number, y: number): Portrait | null;
  foot(at: Chosen): Foot | null;
  ghost(at: Chosen, from: Point): (Portrait & { readonly foot: Foot }) | null;
  outline(cells: readonly Point[]): string;
}

const picture = ({ image, x, y, width, height }: Portrait, name: string, s: number): string =>
  `<image class="${name}" href="${image}" x="${x * s}" y="${y * s}" width="${width * s}" height="${height * s}"/>`;

/** Область или зона по её границе: тонкая линия с тёмной тенью, одной толщины при любом масштабе; `power` — насколько заметно. */
function border(path: string, name: string, s: number, power: number, fill: number, color = '#fffbe8'): string {
  const line = (tone: string, width: number, opacity: number): string => `<path d="${path}" fill="none" stroke="${tone}" stroke-width="${width}" stroke-opacity="${+(opacity * power).toFixed(3)}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  return !path ? '' : `<g class="${name}" transform="scale(${s})"><path d="${path}" fill="${color}" fill-opacity="${fill}"/>${line('#1c1710', 3.6, 0.4)}${line(color, 1.6, 1)}</g>`;
}

/** Силуэт на старом месте и тонкий пунктир от него к новому; у войска вместо пунктира шевроны (`moveArrows.ts`). */
function trail(at: Chosen, from: Point, s: number, art: Art, round: number): string {
  const [left, foot] = [art.ghost(at, from), art.foot(at)];
  if (!left || !foot) return '';
  // Через край карты — короткой стороной.
  const turn = around(left.foot.x, foot.x, round) - left.foot.x;
  const ghost = { ...left, x: left.x + turn, foot: { ...left.foot, x: left.foot.x + turn } };
  const [ax, ay, bx, by] = [ghost.foot.x * s, ghost.foot.y * s, foot.x * s, foot.y * s];
  const far = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [(bx - ax) / far, (by - ay) / far];
  // От края подставки до края подставки, с лёгким изгибом вверх.
  const [p, q] = [ghost.foot.rx * s + 2, foot.rx * s + 3];
  const d = far <= p + q || at.kind === 'army' ? '' : `M${ax + ux * p} ${ay + uy * p}Q${(ax + bx) / 2} ${(ay + by) / 2 - far * 0.12} ${bx - ux * q} ${by - uy * q}`;
  const line = (color: string, width: number, opacity: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-dasharray="0.1 4.6"/>`;
  return (d && `<g class="app-trail">${line('#1c1710', 2.8, 0.5)}${line('#f6efdc', 1.7, 0.95)}</g>`) + `<g opacity="0.72">${picture(ghost, 'app-ghost', s)}</g>`;
}

/** Подставки тех, кто ждёт приказа: свой слой, он пульсирует целиком. Вблизи — дуга перед ногами, издали — круг. */
export function drawWaiting(waiting: readonly Chosen[], s: number, art: Art): string {
  return waiting.map((at) => {
    const foot = art.foot(at);
    if (!foot) return '';
    const [x, y, rx, ry] = [foot.x * s, foot.y * s, foot.rx * s * 1.16, foot.ry * s * 1.25];
    const arc = foot.flat ? `M${x - rx} ${y - ry * 0.35}A${rx} ${ry} 0 1 0 ${x + rx} ${y - ry * 0.35}` : `M${x - rx} ${y}A${rx} ${ry} 0 1 0 ${x + rx} ${y}A${rx} ${ry} 0 1 0 ${x - rx} ${y}`;
    return [[6, 0.22], [3.6, 0.4], [1.7, 1]].map(([width, opacity]) => `<path d="${arc}" fill="none" stroke="#ffd84a" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round"/>`).join('');
  }).join('');
}

/** `s` — сторона клетки на рисунке. */
export const drawMarks = (marks: Marks, s: number, art: Art): string => markParts(marks, s, art).join('');

/** Те же отметки частями, снизу вверх: слой пишет в DOM только ту часть, что сменилась, — спящие с их картинками не разбираются заново из-за другой выбранной клетки. */
export function markParts({ picked, chosen, hints, orders, barren = [], sent = [], zones = [], past = [], sleeping = [], battles = [], hits = [], landings = [], moored = [], war = false, round = 0 }: Marks, s: number, art: Art): string[] {
  const left = (x: number, y: number): number => (x + (y & 1) / 2) * s;
  const k = s / 40;
  /** Предмет на земле клетки, ближе к нижнему краю. */
  const thing = (what: string, { x, y }: Point, name: string, size = 0.85): string => `<g class="${name}" transform="translate(${left(x, y) + s / 2} ${(y + 0.74) * s}) scale(${size * k})">${what}</g>`;
  const center = ({ x, y }: Point): [number, number] => [left(x, y) + s / 2, (y + 0.5) * s];
  // Приказ нацелен дальше, чем стоит отряд (высадка): тонкий пунктир к цели.
  const lines = orders.map(({ to, goal }) => {
    if (!goal) return '';
    const d = `M${center(to).join(' ')}L${center({ ...goal, x: around(goal.x, to.x, round) }).join(' ')}`;
    const line = (color: string, width: number, opacity: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width * k}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-dasharray="${0.1 * k} ${5 * k}"/>`;
    return `<g class="app-aim">${line('#1c1710', 3.4, 0.55)}${line('#f6efdc', 2.1, 1)}</g>`;
  });
  // Спит — фигура приглушена, но не прозрачна, как силуэт старого места.
  const dim = sleeping.map((at) => art.portrait(at, { grow: 1, glow: false })).map((p) => (p ? picture(p, 'app-nap', s).replace('<image', '<image filter="url(#app-nap)"') : '')).join('');
  const nap = dim && `<filter id="app-nap" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.12"/><feComponentTransfer><feFuncR type="linear" slope="0.82" intercept="0.05"/><feFuncG type="linear" slope="0.82" intercept="0.05"/><feFuncB type="linear" slope="0.82" intercept="0.07"/></feComponentTransfer></filter>${dim}`;
  // Куда можно: зона моря — по своей границе. У войска области не обведены: их линии уже есть на карте, вторая двоится; под курсором горит вся область (`drawHover`); клетки работы не обведены, квадрат только под курсором (`drawHover`).
  const area = chosen?.kind === 'army' ? '' : zones.filter((z) => !z.goal).map(({ cells }) => border(art.outline(cells), 'app-hints', s, 0.8, 0.05)).join('');
  const dark = hints.filter((h) => h.dark);
  const edge = dark.length ? border(art.outline(dark), 'app-dark', s, 0.8, 0.22) : '';
  const piers = hints.filter((h) => h.sign === 'port' && !(chosen && h.x === chosen.x && h.y === chosen.y)).map((h) => thing(PIER, h, 'app-pier'));
  const goals = zones.filter((z) => z.goal).map(({ cells }) => border(art.outline(cells), 'app-goal', s, 1, 0.2, '#8fdcff')).join('');
  const ghosts = sent.map((at) => art.portrait(at, { glow: false })).map((p) => (p ? picture(p, 'app-sent', s) : '')).join('');
  const empty = barren.map((at) => thing(PIT, at, 'app-barren', 1.15));
  const busy = !!chosen && !!art.frames(chosen);
  const figure = chosen && !busy && art.portrait(chosen, { grow: 1 });
  const [x, y] = (picked ?? '').split(',').map(Number);
  // Выбранный обведён сам; у клетки города обведён город, у остальных — квадрат.
  const own = (figure || busy) && picked === `${chosen!.x},${chosen!.y}`;
  const town = picked === null || own ? null : art.townGlow(x!, y!);
  const cell = picked === null || own ? '' : town ? picture(town, 'app-picked', s) : squareMark([{ x: x!, y: y! }], 'app-picked', s);
  const fights = (war ? drawBattles(battles, s, art.outline, (path, color) => border(path, 'app-battles', s, 1, 0.14, color), left) : '') + drawHits(hits, s, left) + drawLandings(landings, s, left, art.foot, round, war) + drawMoored(moored, s, left, art.foot);
  return [fights, area + edge + goals + empty.join('') + piers.join(''), ghosts, nap, cell, chosen ? past.map((from) => trail(chosen, from, s, art, round)).join('') : '', figure ? picture(figure, 'app-chosen', s) : '', lines.join('') + (war ? drawMoves(orders, k, center, round) : '')];
}

/** Под курсором: клетка в ровном тонком квадрате, её домики в тончайшей кайме; свой отряд или корабль крупнее; город обведён. */
export interface Hover {
  readonly cell: Point;
  readonly figure: Chosen | null;
  /** Курсор на самом выбранном: он чуть крупнее — его тоже можно коснуться. */
  readonly self?: Chosen | null;
  /** Что сделает касание; знак рисует сам курсор (`aimCursor.ts`). */
  readonly signs?: readonly string[];
}

/** `hints` — клетки для приказа. Пока они есть, игрок выбирает место: загорается только подходящая клетка или область и сам выбранный, на прочих — слабый квадрат. */
export function drawHover({ cell, figure, self = null, signs = [] }: Hover, { hints, zones = [] }: Pick<Marks, 'hints' | 'zones'>, s: number, art: Art): string {
  const here = (p: Point): boolean => p.x === cell.x && p.y === cell.y;
  const lifted = self && !art.frames(self) && art.portrait(self, { grow: 1.12 });
  const me = lifted ? picture(lifted, 'app-hover app-self', s) : '';
  const rim = art.houseGlow(cell.x, cell.y);
  // Тонкий белый квадрат на любой клетке, и с домиками: где курсор, видно, а карта не мигает.
  const faint = squareMark([cell], 'app-cell', s, { line: 0.8 });
  const houses = rim ? picture(rim, 'app-hover app-houses', s) : '';
  if (hints.length) {
    const zone = zones.find((z) => !z.goal && z.cells.some(here))?.cells;
    const fits = !!zone || hints.some(here) || signs.length > 0;
    // Работа есть, но товара на неё уже нет — красноватым, как и запрет у курсора.
    const color = signs.some((n) => n.startsWith('no:')) ? '#f0998a' : '#a9e4ff';
    const lit = zone ? border(art.outline(zone), 'app-hover', s, 1, 0.2, color) : fits ? squareMark([cell], 'app-hover', s, { color, ...(hints.find(here)?.far ? { line: 0.6, fill: 0.1 } : { fill: rim ? 0.08 : 0.2 }) }) : faint;
    return lit + houses + me;
  }
  if (lifted) return me;
  const town = figure?.kind === 'fleet' ? null : art.townGlow(cell.x, cell.y);
  const big = figure && !art.frames(figure) && art.portrait(figure, { grow: 1.12, glow: false });
  if (!town && !big) return faint + houses;
  return (town ? picture(town, 'app-hover', s) : '') + (big ? picture(big, 'app-hover', s) : '');
}
