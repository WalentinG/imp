// Что рисуется поверх карты: выбранная клетка, где есть работа, значки приказов черновика. Самих отрядов с приказом двигает карта (`draftBoard`). Строки SVG в координатах клетки 40×40.
import type { Chosen, Foot, Portrait, Spot } from './atlas.ts';
import type { Mark } from './draftMarks.ts';
import { drawHits, type Hit } from './against.ts';
import { drawBattles, type BattleSpot } from './battleMarks.ts';
import { around, type Point } from './forceOrders.ts';
import { SIGNS, inside } from './mapSigns.ts';

const stroke = (d: string, color: string, width: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** У перехода, похода и плавания значка на карте нет: фигура и так видна на новом месте, с галочкой. Он есть только у курсора. */
const QUIET = new Set(['move', 'march', 'sail']);
/** Искали и не нашли: мельче и бледнее значка работы, чтобы не спорить с ним. */
const BARREN = `<g opacity=".8"><circle r="11.500" fill="#d8cfbb" stroke="#4d4437" stroke-width="1.500"/>${stroke('M-4.500 -4.500L4.500 4.500M4.500 -4.500L-4.500 4.500', '#5f5344', 3)}</g>`;


/** Приказ принят: зелёная галочка. */
const tick = (x: number, y: number, size: number): string =>
  `<g class="app-done" transform="translate(${x} ${y}) scale(${size})"><circle r="6.500" fill="#2f8f46" stroke="#fff8e4" stroke-width="1.400"/>${stroke('M-2.800 .2L-.8 2.400L3 -2.200', '#fff', 1.8)}</g>`;

/** У перехода своего значка нет: отряд и так виден на новом месте. */
const signAt = (sign: string, x: number, y: number, size = 1): string =>
  QUIET.has(sign) || !inside(sign) ? '' : `<g transform="translate(${x} ${y}) scale(${size})"><circle r="11.500" fill="#fff" stroke="#2a2118" stroke-width="1.200"/>${inside(sign)}</g>`;

export interface Marks {
  /** Ширина карты по кругу, в клетках; у плоской карты поля нет. */
  readonly round?: number;
  /** Клетка в рамке. */
  readonly picked: string | null;
  /** Выбранный отряд или флот: вместо рамки — его фигура с сиянием, размер прежний. */
  readonly chosen: Chosen | null;
  /** Клетки, куда можно нажать; `sign` — что там произойдёт, `dark` — неоткрытое, под тенью его красят ярче; `far` — работа там ничего не даст: значок бледный, пятно слабое; `goods` — товары, к которым ведёт дорога: их значки рядом со значком работы. */
  readonly hints: readonly { readonly x: number; readonly y: number; readonly sign?: string; readonly dark?: boolean; readonly far?: boolean; readonly goods?: readonly string[] }[];
  readonly orders: readonly Mark[];
  /** Где исследователь уже искал и ничего нет; найденную руду карта показывает сама. */
  readonly barren?: readonly Point[];
  /** Кто ещё ждёт приказа: их подставки мягко пульсируют золотым. */
  readonly waiting?: readonly Chosen[];
  /** Спящие (Г6): у ног значок сна; касание будит. */
  readonly sleeping?: readonly Chosen[];
  /** Откуда уходит выбранный, если приказ ему уже дан: там серый силуэт. */
  readonly past?: readonly Point[];
  /** Корабли, посланные в темноту: карта рисует их под тенью, поэтому их картинка ещё и поверх неё. */
  readonly sent?: readonly Chosen[];
  /** Зоны моря и области: `goal` — сюда плывёт корабль, заливка и контур; прочие — куда можно приказать, область или зона, каждая своим контуром. */
  readonly zones?: readonly { readonly cells: readonly Point[]; readonly goal?: boolean }[];
  /** Что сделает касание клетки: значки приказов у курсора; пусто — ничего. */
  readonly aim?: (spot: Spot) => readonly string[];
  /** Бои хода с игроком (`battleMarks.ts`): область обведена, у города сабли. */
  readonly battles?: readonly BattleSpot[];
  /** Прочее против игрока за ход (`against.ts`): война, перехват, морской бой — знак с флагом врага. */
  readonly hits?: readonly Hit[];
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
  townGlow(x: number, y: number): Portrait | null;
  foot(at: Chosen): Foot | null;
  ghost(at: Chosen, from: Point): (Portrait & { readonly foot: Foot }) | null;
  outline(cells: readonly Point[]): string;
}

const picture = ({ image, x, y, width, height }: Portrait, name: string, s: number): string =>
  `<image class="${name}" href="${image}" x="${x * s}" y="${y * s}" width="${width * s}" height="${height * s}"/>`;

/** Мягкое свечение по линии границы: широкие бледные полосы и тонкая яркая; `power` — насколько заметно. */
function glow(path: string, name: string, s: number, power: number, fill: number, color = '#ffdf6b'): string {
  const line = (width: number, opacity: number): string => `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width / 40}" stroke-opacity="${+(opacity * power).toFixed(3)}" stroke-linejoin="round"/>`;
  return !path ? '' : `<g class="${name}" transform="scale(${s})"><path d="${path}" fill="${color}" fill-opacity="${fill}"/>${line(7, 0.16)}${line(4.5, 0.22)}${line(2.6, 0.35)}${line(1.1, 0.95)}</g>`;
}

/** Силуэт на старом месте и тонкий пунктир от него к новому. */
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
  const d = far <= p + q ? '' : `M${ax + ux * p} ${ay + uy * p}Q${(ax + bx) / 2} ${(ay + by) / 2 - far * 0.12} ${bx - ux * q} ${by - uy * q}`;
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
export function drawMarks({ picked, chosen, hints, orders, barren = [], sent = [], zones = [], past = [], sleeping = [], battles = [], hits = [], round = 0 }: Marks, s: number, art: Art): string {
  const left = (x: number, y: number): number => (x + (y & 1) / 2) * s;
  const k = s / 40;
  const center = ({ x, y }: Point): [number, number] => [left(x, y) + s / 2, (y + 0.5) * s];
  const stacked = new Map<string, number>();
  const lines = orders.map(({ to, sign, goal, who }) => {
    const b = center(to);
    const d = goal ? `M${b.join(' ')}L${center({ ...goal, x: around(goal.x, to.x, round) }).join(' ')}` : '';
    const path = !goal ? '' : `<path d="${d}" fill="none" stroke="#fff" stroke-width="${6 * k}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${sign === 'attack' ? '#b01818' : '#1e4d8f'}" stroke-width="${3 * k}" stroke-dasharray="${7 * k} ${5 * k}" stroke-linecap="round"/>`;
    // Значок — у ног фигуры, у корабля — у ватерлинии справа: картинку он не закрывает, а корабль, идущий домой, — и город.
    const foot = who && art.foot({ ...to, ...who });
    // Фигуры не нашлось — внизу клетки; значки одной клетки — в ряд влево, иначе виден только последний.
    const beside = stacked.get(`${b}`) ?? 0;
    if (!foot) stacked.set(`${b}`, beside + 1);
    const [sx, sy] = foot ? [(foot.x + foot.rx * 0.75) * s, foot.y * s + 2 * k] : [b[0] + (8 - 15 * beside) * k, b[1] + 13 * k];
    return path + (SIGNS[sign] && !QUIET.has(sign) ? signAt(sign, sx, sy, 0.62 * k) + tick(sx + 6 * k, sy + 5 * k, 0.58 * k) : tick(sx, sy, 0.8 * k));
  });
  // Спит — фигура приглушена, но не прозрачна, как силуэт старого места; значок сна там же, где значок приказа, без галочки.
  const dim = sleeping.map((at) => art.portrait(at, { grow: 1, glow: false })).map((p) => (p ? picture(p, 'app-nap', s).replace('<image', '<image filter="url(#app-nap)"') : '')).join('');
  const nap = dim && `<filter id="app-nap" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.12"/><feComponentTransfer><feFuncR type="linear" slope="0.82" intercept="0.05"/><feFuncG type="linear" slope="0.82" intercept="0.05"/><feFuncB type="linear" slope="0.82" intercept="0.07"/></feComponentTransfer></filter>${dim}`;
  const naps = sleeping.map((at) => {
    const foot = art.foot(at);
    if (!foot) return '';
    return signAt('sleep', (foot.x + foot.rx * 0.75) * s, foot.y * s + 2 * k, 0.62 * k);
  });
  // Клетки рядом — одно пятно: что на каждой, говорит значок.
  const apart = zones.filter((z) => !z.goal);
  const near = hints.filter((h) => !h.far);
  const area = (apart.length ? apart.map(({ cells }) => cells) : [near]).map((cells) => (cells.length ? glow(art.outline(cells), 'app-hints', s, 0.75, apart.length ? 0.07 : 0.2) : '')).join('');
  const far = hints.filter((h) => h.far);
  const faint = far.length ? glow(art.outline(far), 'app-far', s, 0.3, 0.04) : '';
  const dark = hints.filter((h) => h.dark);
  const edge = dark.length ? glow(art.outline(dark), 'app-dark', s, 0.5, 0.3) : '';
  const goals = zones.filter((z) => z.goal).map(({ cells }) => glow(art.outline(cells), 'app-goal', s, 1, 0.28, '#8fdcff')).join('');
  const ghosts = sent.map((at) => art.portrait(at, { glow: false })).map((p) => (p ? picture(p, 'app-sent', s) : '')).join('');
  // На клетке выбранного значок — поверх фигуры: коснуться можно и её.
  const atChosen = (h: Point): boolean => !!chosen && h.x === chosen.x && h.y === chosen.y;
  // Значок клетки помечен ею: под курсором его прячет `drawHover`, на его месте — крупный.
  const badge = ({ x, y, sign, far: off, goods = [] }: Marks['hints'][number]): string => {
    if (!sign) return '';
    const [bx, by] = [left(x, y) + s - 11 * k, (y + 1) * s - 11 * k];
    const aims = goods.map((good, i) => signAt(good, bx - (15 + 12 * i) * k, by + 2 * k, 0.62 * k)).join('');
    // Перечёркнутый значок бледен сам: черта должна читаться.
    return `<g class="at-${x}-${y}"${off && !sign.startsWith('no:') ? ' opacity=".45"' : ''}>${aims}${signAt(sign, bx, by, 0.72 * k)}</g>`;
  };
  const signs = hints.filter((h) => !atChosen(h)).map(badge);
  const empty = barren.map(({ x, y }) => `<g class="app-barren" transform="translate(${left(x, y) + s - 11 * k} ${(y + 1) * s - 11 * k}) scale(${0.56 * k})">${BARREN}</g>`);
  const figure = chosen && art.portrait(chosen, { grow: 1 });
  const [x, y] = (picked ?? '').split(',').map(Number);
  // Выбранный светится сам; у клетки города светится город, у остальных — контур.
  const own = figure && picked === `${chosen!.x},${chosen!.y}`;
  const town = picked === null || own ? null : art.townGlow(x!, y!);
  const cell = picked === null || own ? '' : town ? picture(town, 'app-picked', s) : glow(art.outline([{ x: x!, y: y! }]), 'app-picked', s, 1, 0.1);
  const fights = drawBattles(battles, s, art.outline, (path, color) => glow(path, 'app-battles', s, 0.9, 0.16, color), left, round) + drawHits(hits, s, left);
  return fights + area + faint + edge + goals + empty.join('') + signs.join('') + ghosts + nap + cell + (chosen ? past.map((from) => trail(chosen, from, s, art, round)).join('') : '') + (figure ? picture(figure, 'app-chosen', s) : '') + hints.filter(atChosen).map(badge).join('') + naps.join('') + lines.join('');
}

/** Под курсором: свой отряд или корабль крупнее, но без сияния; город светится; иначе — слабый контур клетки. */
export interface Hover {
  readonly cell: Point;
  readonly figure: Chosen | null;
  /** Курсор на самом выбранном: он чуть крупнее и светится ярче — его тоже можно коснуться. */
  readonly self?: Chosen | null;
  /** Что сделает касание: курсор становится его значком, мелкие значки этой области на время прячутся. */
  readonly signs?: readonly string[];
}

/** `hints` — клетки для приказа. Пока они есть, игрок выбирает место: загорается только подходящая клетка или область и сам выбранный, остальное на курсор не отвечает. */
export function drawHover({ cell, figure, self = null, signs = [] }: Hover, { hints, zones = [] }: Pick<Marks, 'hints' | 'zones'>, s: number, art: Art): string {
  const here = (p: Point): boolean => p.x === cell.x && p.y === cell.y;
  const lifted = self && art.portrait(self, { grow: 1.25 });
  const me = lifted ? picture(lifted, 'app-hover app-self', s) : '';
  if (hints.length) {
    // Куда пойдёт приказ — синим, как и зона, куда корабль уже плывёт: область или зона целиком, у работы — клетка.
    const area = zones.find((z) => !z.goal && z.cells.some(here))?.cells ?? (hints.some(here) || signs.length ? [cell] : null);
    // Работа есть, но товара на неё уже нет — подсветка красноватая, как и перечёркнутый курсор.
    const lit = area ? glow(art.outline(area), 'app-hover', s, 1, 0.28, signs.some((n) => n.startsWith('no:')) ? '#e8907c' : '#8fdcff') : '';
    // Значок приказа — сам курсор (`aimCursor.ts`): мелкие значки области на это время прячутся.
    const hide = signs.length && area ? `<style>${area.map(({ x, y }) => `.at-${x}-${y}`).join(',')}{display:none}</style>` : '';
    return lit + me + hide;
  }
  if (lifted) return me;
  const town = figure?.kind === 'fleet' ? null : art.townGlow(cell.x, cell.y);
  const big = figure && art.portrait(figure, { grow: 1.25, glow: false });
  if (!town && !big) return glow(art.outline([cell]), 'app-hover', s, 0.6, 0.06);
  return (town ? picture(town, 'app-hover', s) : '') + (big ? picture(big, 'app-hover', s) : '');
}
