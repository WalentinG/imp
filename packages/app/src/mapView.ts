// Вкладка «Карта»: загрузка и ошибки, снимок державы, отметки поверх, кнопки масштаба, мини-карта. Рисует `@imp/atlas` (`atlas.ts`).
import type { Game, PowerId } from '@imp/rules';
import { SPARE, atlasMap, canvases, openLand, type AtlasMap, type Camera, type Chosen, type Spot } from './atlas.ts';
import { button, el, fill } from './dom.ts';
import { mapLayers } from './mapLayers.ts';
import { seenOf, type Draft } from './draft.ts';
import { around } from './forceOrders.ts';
import { draftBoard, draftMarks, type DraftBoard, type Mark } from './draftMarks.ts';
import { mapData, type MapBoard } from './mapData.ts';
import { aimCursor } from './aimCursor.ts';
import { cellLabel, drawLabel } from './cellLabel.ts';
import { drawHover, drawWaiting, markParts, veilPath, type Marks } from './mapMarks.ts';
import { miniMap } from './miniMap.ts';
import { beatWorkers, drawWorkers, posed } from './workers.ts';
import { starTags, starsOf } from './gleam.ts';
import { watching } from './watching.ts';
import { zoomFor } from './shipZoom.ts';
import type { Menu } from './tapMenu.ts';
import { PAUSE, mapFlight } from './mapFlight.ts';
import { clearOf, freeMiddle, into, type Box } from './mapRoom.ts';

/** Масштаб первого показа: на телефоне клетка около 58 точек, на широком экране — около 77: предметы читаются без «Ближе». */
const firstZoom = (): number => (canvases.clientWidth < 700 ? 0.9 : 1.2);
/** Сторона клетки, в которой рисует `drawMarks`. */
const CELL = 40;
const SVG = 'http://www.w3.org/2000/svg';
/** От каких отметок зависит слой: сменились только чужие — он не считается заново. Прочие отметки — дело слоя `pens`. */
const RINGS: readonly string[] = ['waiting'];
const CREW: readonly string[] = ['chosen'];
const ASIDE: readonly string[] = ['waiting', 'aim', 'tool'];
/** Отметка та же: данные — по содержимому, ответ клетки (`aim`) — только сам. */
const sameMark = (a: unknown, b: unknown): boolean => a === b || (typeof a !== 'function' && typeof b !== 'function' && JSON.stringify(a ?? null) === JSON.stringify(b ?? null));

export interface MapView {
  readonly root: HTMLElement;
  /** Мини-карта: место ей даёт правая панель. */
  readonly mini: HTMLElement;
  zoom(factor: number): void;
  /** К своей столице. Масштаб меняется, только если карту отдалил корабль: возвращается тот, что был до него. */
  home(): void;
  /** Показать снимок державы и приказы черновика на нём; место на карте и отметки остаются. Другой черновик землю не пересчитывает. */
  show(game: Game, me: PowerId, draft: Draft): void;
  /** Отметки поверх карты: выбранная клетка, куда нажать, приказы. Меняются только названные. */
  mark(next: Partial<Marks>): void;
  /** Подвинуть карту, чтобы клетка оказалась посередине; `onlyHidden` — только если её не видно. До первого показа запоминается последний вызов. */
  focus(x: number, y: number, onlyHidden?: boolean): void;
  /** Выбор у клетки (`tapMenu.ts`): висит над ней и едет с картой; `null` — убрать. */
  menu(next: Menu | null): void;
  /** Короткая строка вверху карты: касаний не ловит и гаснет сама; новая сменяет прежнюю. */
  hint(text: string): void;
}

/** `covers` — что лежит поверх карты: под ним клетку не видно. */
export function mapView(onCell: (x: number, y: number, ship?: Chosen, who?: Chosen, far?: boolean) => void, covers: () => readonly HTMLElement[]): MapView {
  let map: AtlasMap | null = null;
  let last: { game: Game; me: PowerId } | null = null;
  /** Приказы, которые видно на карте, и снимок без них. */
  let planned: readonly Mark[] = [];
  let bare: MapBoard | null = null;
  /** Снимок с приказами: то, что сейчас на карте. */
  let shown: (MapBoard & DraftBoard) | null = null;
  let over: Spot | null = null;
  let marks: Marks = { picked: null, chosen: null, hints: [], orders: [] };
  let at: Camera = { left: 0, top: 0, cell: 1 };
  let home: { x: number; y: number } | null = null;
  let first = true;
  /** Камера первого показа известна; до неё `focus` ждёт в `wanted`. */
  let placed = false;
  /** Первый показ уже сдвинут на середину свободного места. */
  let centred = false;
  /** Первый показ закончен: дальше карта переезжает плавно. */
  let settled = false;
  /** Сколько раз карту звали показать клетку. */
  let calls = 0;
  let wanted: Parameters<MapView['focus']> | null = null;

  const layers = mapLayers();
  const { marked, write } = layers;
  /** Ширина карты по кругу, в клетках; 0 — плоская. */
  let round = 0;
  const mini = miniMap((x, y) => {
    flight.stop();
    map?.look(x, y);
  });
  /** Дымка дальнего перелёта: закрывает карту, пока та прыгает. */
  const haze = el('div', { className: 'haze' });
  const status = el('div', { className: 'mapnote' });
  const root = el('div', { className: 'mapwrap' }, canvases, ...layers.nodes, haze, status);
  // Кто смотрит: карту не видят — слои стоят и не пересобираются, едет — стоят картинки (`watching.ts`).
  const watch = watching(root, () => settle());
  const beat = beatWorkers(layers.crew, watch);

  const say = (text: string, ...more: HTMLElement[]): void => {
    fill(status, el('p', { textContent: text }), ...more);
    status.hidden = false;
  };
  const failed = (error: unknown): void => {
    const reason = error instanceof Error ? error.message : String(error);
    if (/WebGL/.test(reason)) return say('Карту не показать: ей нужен WebGL 2, а в этом браузере его нет или он выключен. Обновите браузер или откройте игру в другом. Партия сохранена, остальные вкладки работают.');
    say(`Карту не показать: ${reason}. Партия сохранена.`, button('Повторить', load));
  };

  /** Что закрывает карту, в точках канвы; чего на экране нет или что лежит рядом с картой, не в счёт. */
  const covered = (): Box[] => {
    const own = canvases.getBoundingClientRect();
    return covers().map((node) => node.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.right > own.left && b.left < own.right && b.top < own.bottom - 1 && b.bottom > own.top + 1)
      .map((b) => ({ left: b.left - own.left, top: b.top - own.top, right: b.right - own.left, bottom: b.bottom - own.top }));
  };
  const flight = mapFlight(() => at, () => [canvases.clientWidth, canvases.clientHeight, round], (step) => {
    haze.style.opacity = String(step.haze);
    // Новую камеру карта сообщит только со следующим кадром, а следующий сдвиг может прийти раньше.
    at = step.at;
    map?.camera(at);
  }, (goal) => map?.ready(goal) ?? false);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /** Камера, от которой считать следующий сдвиг: едет — та, к которой едет. */
  const bound = (): Camera => flight.goal ?? at;
  /** К этой камере: плавно, а в первый раз, без зрителя и без движения в настройках — сразу. */
  const head = (next: Camera): void => {
    if (settled && watch.seen && !still.matches) return flight.to(next);
    flight.stop();
    at = next;
    map?.camera(at);
  };
  /** Карта ехала, а её взяли пальцем: куда ехала. Просто касание — не приказ: место под пальцем уходило, — карта доезжает. */
  let cut: Camera | null = null;
  const grab = (e: Event): void => {
    if (canvases.contains(e.target as Node)) cut = flight.stop();
  };
  root.addEventListener('pointerdown', grab, true);
  root.addEventListener('wheel', grab, { capture: true, passive: true });
  /** Сдвинуть карту на столько точек экрана. */
  const shift = (dx: number, dy: number): void => {
    const from = bound();
    head({ ...from, left: from.left + dx, top: from.top + dy });
  };
  /** Где на экране середина клетки при этой камере. */
  const spotOf = ({ left, top, cell }: Camera, x: number, y: number): [number, number] => [left + around(x + (y & 1) / 2 + 0.5, (canvases.clientWidth / 2 - left) / cell, round) * cell, top + (y + 0.5) * cell];
  /** Сторона клетки до выбора корабля; `null` — карта не отдалена. */
  let land: number | null = null;
  /** Масштаб вокруг середины окна. */
  const scale = (k: number): void => {
    const [w, h] = [canvases.clientWidth, canvases.clientHeight];
    const from = bound();
    head({ left: w / 2 + (from.left - w / 2) * k, top: h / 2 + (from.top - h / 2) * k, cell: from.cell * k });
  };
  /** Масштаб под выбранного (`shipZoom.ts`); сам он остаётся на том же месте экрана. */
  const rescale = (): void => {
    const { chosen } = marks;
    if (!map || !placed || !chosen) return;
    const next = zoomFor(chosen.kind, bound().cell, land);
    land = next.land;
    const k = next.cell / bound().cell;
    if (Math.abs(k - 1) < 0.01) return;
    const [w, h] = [canvases.clientWidth, canvases.clientHeight];
    const spot = (): [number, number] => spotOf(bound(), chosen.x, chosen.y);
    const [x, y] = spot();
    scale(k);
    if (x < 0 || y < 0 || x > w || y > h) return;
    const [nx, ny] = spot();
    shift(x - nx, y - ny);
  };

  /** Нижний край того, что лежит вверху карты. */
  const lidOf = (): number => Math.max(0, ...covered().filter((b) => b.bottom < canvases.clientHeight / 2).map((b) => b.bottom));
  let menu: Menu | null = null;
  /** Меню — над клеткой, а у верхнего края под ней; за край окна не выходит. Клетка ушла из окна — меню не видно. */
  /** Размер меню и край того, что вверху карты: меряются после смены меню и отметок, а не на каждый кадр движения. */
  let hung: { wide: number; high: number; lid: number } | null = null;
  const hang = (): void => {
    if (!menu) return;
    const { root: node, at: { x, y } } = menu;
    const { wide, high, lid } = (hung ??= { wide: node.offsetWidth, high: node.offsetHeight, lid: lidOf() });
    const [w, h] = [canvases.clientWidth, canvases.clientHeight];
    const [cx, cy] = spotOf(at, x, y);
    const top = cy - at.cell * 0.75 - high;
    node.style.visibility = cx < 0 || cy < 0 || cx > w || cy > h ? 'hidden' : '';
    node.style.left = `${Math.max(8, Math.min(w - wide - 8, cx - wide / 2))}px`;
    node.style.top = `${top > lid + 6 ? top : cy + at.cell * 0.75}px`;
  };
  /** Камера, при которой нарисован слой отметок: он с тем же запасом, что и карта, и при сдвиге едет целиком. */
  let drawn: Camera | null = null;
  /** Камера сдвинулась: отметки и рамка мини-карты едут за ней. */
  const follow = (camera: Camera): void => {
    // Никто не выбран, а масштаб сменил сам игрок: прежний возвращать незачем.
    if (!marks.chosen && !flight.goal && Math.abs(camera.cell / at.cell - 1) > 0.01) land = null;
    at = camera;
    watch.moved(at, canvases.clientWidth, canvases.clientHeight, round);
    hang();
    const [dx, dy] = drawn ? [at.left - drawn.left, at.top - drawn.top] : [0, 0];
    const far = !drawn || drawn.cell !== at.cell || Math.max(Math.abs(dx), Math.abs(dy)) > SPARE;
    if (far) {
      drawn = at;
      if (layers.place(at, CELL)) {
        rings();
        workers();
        stale.pens = true;
      }
      gleam();
    }
    layers.slide(far ? 0 : dx, far ? 0 : dy);
    mini.frame(at, canvases.clientWidth, canvases.clientHeight);
    // Кадр до первого показа (`first`) снят ещё не у столицы.
    if (first || placed) return;
    if (!centred) {
      centred = true;
      const [w, h] = [canvases.clientWidth, canvases.clientHeight];
      const { x, y } = freeMiddle(w, h, covered());
      if (Math.hypot(x - w / 2, y - h / 2) > 1) return shift(x - w / 2, y - h / 2);
    }
    placed = true;
    rescale();
    if (wanted) focus(...wanted);
    settled = true;
  };
  const focus = (x: number, y: number, onlyHidden = false): void => {
    calls++;
    if (!placed) {
      wanted = [x, y, onlyHidden];
      return;
    }
    const { cell } = bound();
    const [cx, cy] = spotOf(bound(), x, y);
    const inside = cx > 0 && cy > 0 && cx < canvases.clientWidth && cy < canvases.clientHeight + cell;
    const [w, h, over] = [canvases.clientWidth, canvases.clientHeight, covered()];
    if (onlyHidden && inside) {
      // Под карточкой или рамкой — сдвиг ровно из-под неё; у самого края окна — ровно в окно.
      const { x: dx, y: dy } = clearOf({ x: cx, y: cy }, cell, h, over);
      const [ex, ey] = [into(cx, cell, w), into(cy, cell, h)];
      if (dx || dy) shift(dx, dy);
      else if (ex || ey) shift(ex, ey);
      return;
    }
    const to = freeMiddle(w, h, over);
    shift(to.x - cx, to.y - cy);
  };

  /** Что пора считать заново: сменились снимок, масштаб или отметки, от которых слой зависит. Остальное стоит. */
  const stale = { rings: true, crew: true, pens: true, gleam: true };
  const renew = (): void => void (stale.rings = stale.crew = stale.pens = stale.gleam = true);
  /** Размер знаков издали зависит от масштаба, поэтому подставки пересчитываются и с ним. */
  const rings = (): void => {
    stale.rings = false;
    write.rings(map && !first ? drawWaiting(marks.waiting ?? [], CELL, map) : '');
  };
  /** Работающие; выбранный — в белой кайме. Издали их рисует сама карта знаком. */
  const workers = (): void => {
    const { chosen } = marks;
    const all = map && !first ? (shown?.units ?? []).flatMap((at) => {
      const frames = map!.frames(at, chosen?.x === at.x && chosen.y === at.y && chosen.kind === at.kind);
      return frames ? [{ at, frames }] : [];
    }) : [];
    stale.crew = false;
    if (write.crew(drawWorkers(all, CELL))) beat.recast(all.map((worker) => worker.at));
  };
  /** Вспышки стоят в точках слоя при камере `drawn`; только те, что в окне: запас слоя за его краем не виден. Издали блеска нет. */
  const gleam = (): void => {
    if (!map || first || !drawn) return;
    stale.gleam = false;
    if (!watch.near) return layers.stars([]);
    const camera = { ...drawn, left: drawn.left + SPARE, top: drawn.top + SPARE };
    const [w, h, x0, y0] = [canvases.clientWidth, canvases.clientHeight, SPARE - (at.left - drawn.left), SPARE - (at.top - drawn.top)];
    const stars = starsOf(map.finds(), camera, w + 2 * SPARE, h + 2 * SPARE, round);
    layers.stars(starTags(stars.filter((s) => s.left + s.size > x0 && s.top + s.size > y0 && s.left - s.size < x0 + w && s.top - s.size < y0 + h)));
  };
  /** Что из мигающего и дымящего в окне: нет ждущих — подставки не мигают, нет поля боя — дым стоит. */
  const sights = (): void => {
    root.classList.toggle('lull', !(marks.waiting ?? []).some((c) => watch.inView(c.x, c.y)));
    const smokes = [...(marks.battles ?? []).map((b) => b.sign), ...(marks.hits ?? []).filter((hit) => hit.kind !== 'caught').map((hit) => hit.at)];
    root.classList.toggle('smokeless', !smokes.some((p) => watch.inView(p.x, p.y)));
  };
  /** Отметки сменились, пока карту не видели: перерисовать, когда покажут. */
  let held = false;
  let queued = false;
  const pen = (): void => {
    queued = held = false;
    if (!map || first) return;
    if (stale.gleam) gleam();
    if (stale.rings) rings();
    if (stale.crew) workers();
    if (stale.pens) {
      stale.pens = false;
      layers.pens(markParts({ ...marks, round }, CELL, map));
    }
    sights();
    hover(over);
  };
  /** Отметки сменились: перерисовать один раз, когда касание обработано до конца, — до ближайшего кадра. */
  const later = (): void => {
    if (!watch.seen) return void (held = true);
    if (queued) return;
    queued = true;
    queueMicrotask(pen);
  };
  /** Карту показали или она встала: отложенное рисуется, блеск и мигание — по тому, что теперь в окне. */
  const settle = (): void => {
    if (!watch.seen) return;
    if (held) pen();
    else if (watch.calm) {
      gleam();
      sights();
    }
    beat.wake();
  };
  /** Свой отряд или флот под курсором, кроме уже выбранного. */
  const figureAt = ({ x, y, ship, who }: Spot): Chosen | null => {
    const me = last?.me;
    if (!shown || !me) return null;
    const taken = (c: Chosen): boolean => marks.chosen?.x === c.x && marks.chosen.y === c.y && marks.chosen.kind === c.kind;
    if (who) return who.owner === me && !taken(who) ? who : null;
    const here = ship?.owner === me ? [{ ...ship, kind: 'fleet' }] : [...shown.units, ...shown.armies.map((a) => ({ ...a, kind: 'army' }))].filter((u) => u.owner === me && u.x === x && u.y === y);
    return here.find((c) => !taken(c)) ?? null;
  };
  /** Чужой корабль под курсором: касание расскажет о флоте. */
  const strangeAt = ({ ship, who }: Spot): Chosen | null => (ship && !who && ship.owner !== last?.me ? { ...ship, kind: 'fleet' } : null);
  /** На клетке свой отряд, и он нарисован знаком, а не фигурой. */
  const farAt = (x: number, y: number): boolean => {
    const at = shown?.units.find((u) => u.owner === last?.me && u.x === x && u.y === y);
    return !!at && map?.foot(at)?.flat === false;
  };
  /** Курсор на выбранном: на его фигуре, корабле или клетке. */
  const selfAt = (under: Spot): Chosen | null => {
    const { chosen } = marks;
    if (!chosen) return null;
    const is = (c: Chosen | null | undefined): boolean => !!c && c.x === chosen.x && c.y === chosen.y && (c.kind === chosen.kind || (chosen.kind === 'fleet') === (c.kind === 'fleet'));
    if (under.ship || under.who) return is(under.ship ? { ...under.ship, kind: 'fleet' } : under.who) ? chosen : null;
    return under.x === chosen.x && under.y === chosen.y ? chosen : null;
  };
  const hover = (under: Spot | null): void => {
    over = under;
    // Над фигурой светится её клетка; пока выбирают место приказа — клетка под курсором.
    const spot = under?.who && !marks.hints.length ? { ...under, x: under.who.x, y: under.who.y } : under;
    const self = under && selfAt(under);
    const same = spot && marks.picked === `${spot.x},${spot.y}`;
    const signs = under ? aimAt(under) : [];
    const figure = spot && (figureAt(spot) ?? (signs.length ? null : strangeAt(spot)));
    // Пока выбирают место, голубым горит только то, где касание прикажет: курсор и подсветка говорят одно. Своя фигура, которую касание выберет, растёт, как обычно.
    const idle = marks.hints.length > 0 && !!marks.aim && !signs.length;
    const quiet = !map || !spot || (same && !figure && !self);
    // Фигура под курсором говорит за себя; иначе клетка подписана.
    const label = spot && !quiet && !figure && !self && !under?.ship && last && shown ? cellLabel(seenOf(last), last.me, shown, spot.x, spot.y) : null;
    write.glass(quiet || !map || !spot ? '' : drawHover({ cell: { x: spot.x, y: spot.y }, figure, self, signs }, idle ? { hints: [] } : marks, CELL, map) + (label ? drawLabel(label, spot, CELL, bound().cell) : ''));
    const town = spot && shown?.towns.some((t) => t.x === spot.x && t.y === spot.y);
    const work = spot && marks.hints.some((h) => h.x === spot.x && h.y === spot.y);
    // Выбран тот, кто ждёт приказа, — курсор его инструмент; над другим своим отрядом и там, где нажать есть смысл, — рука.
    const other = !!figure && !signs.length;
    canvases.style.cursor = (under && !other && !(self && !signs.length) ? aimCursor(signs, marks.tool ?? null) : null) ?? (work || self || other || (!marks.hints.length && town) ? 'pointer' : '');
  };
  /** Значки у курсора: ответ клетки считается один раз, пока не сменились клетка и отметки. */
  let aimed: { key: string; signs: readonly string[] } | null = null;
  const aimAt = (spot: Spot): readonly string[] => {
    const key = JSON.stringify([spot.x, spot.y, spot.ship, spot.who, farAt(spot.x, spot.y)]);
    if (aimed?.key !== key) aimed = { key, signs: marks.aim?.({ ...spot, far: farAt(spot.x, spot.y) }) ?? [] };
    return aimed.signs;
  };
  /** Что карта показывает сейчас: снимок без приказов и ключ того, что в нём меняют приказы. */
  let sent: { board: MapBoard; key: string } | null = null;
  const showBoard = (on: AtlasMap, board: MapBoard, of: { game: Game; me: PowerId }): void => {
    bare = board;
    shown = posed(draftBoard(board, seenOf(of), of.me, planned), marks.sleeping ?? []);
    // Черновик и сон меняют в снимке только фигуры и стройки: те же — карта уже такая, рисовать её заново незачем.
    const key = JSON.stringify([shown.units, shown.armies, shown.fleets, shown.plans]);
    if (sent?.board === board && sent.key === key) return;
    sent = { board, key };
    on.show(shown);
    renew();
  };
  /** Приказ дан — отряд переезжает: его картинка скользит со старого места и гаснет на новом. */
  const ride = (on: AtlasMap, before: readonly Mark[]): void => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const known = new Set(before.map((m) => `${m.names}:${m.to.x},${m.to.y}`));
    for (const { from, to, key, names, who } of planned) {
      if (known.has(`${names}:${to.x},${to.y}`) || (from.x === to.x && from.y === to.y)) continue;
      // Корабль обходит сушу, а прямой путь шёл бы через неё: он просто встаёт на новое место.
      if (key === 'ships') continue;
      const kind = key === 'regiments' ? 'army' : who?.kind;
      const at = kind && { ...to, owner: last!.me, kind };
      const [start, end] = at ? [on.ghost(at, from, { grow: 1, glow: false }), on.foot(at)] : [null, null];
      if (!start || !end) continue;
      const image = marked.appendChild(document.createElementNS(SVG, 'image'));
      for (const [name, value] of Object.entries({ href: start.image, x: start.x * CELL, y: start.y * CELL, width: start.width * CELL, height: start.height * CELL })) image.setAttribute(name, String(value));
      const path = `translate(${(end.x - start.foot.x) * CELL}px, ${(end.y - start.foot.y) * CELL}px)`;
      image.animate([{ transform: 'none', opacity: 1 }, { transform: path, opacity: 1, offset: 0.75 }, { transform: path, opacity: 0 }], { duration: 420, easing: 'ease-in-out' }).onfinish = () => image.remove();
    }
  };
  const draw = (): void => {
    if (!map || !last) return;
    const { game, me } = last;
    try {
      const { grid, board } = mapData(game, me);
      openLand(map, grid, !first);
      showBoard(map, board, last);
      round = game.board.wrap ? game.board.w : 0;
      layers.wrap(round, CELL);
      layers.veil(veilPath(board.hidden, CELL, round));
      mini.show(game, board, me, map.color);
      home = board.towns.find((t) => t.type === 'capital' && board.owners[t.province] === me) ?? home;
      // Первый показ — у столицы; к тому, чей ход, карту тут же ведёт `focus`.
      if (first && home) map.look(home.x, home.y, firstZoom());
      first = false;
      renew();
      later();
      status.hidden = true;
    } catch (error) {
      failed(error);
    }
  };

  function load(): void {
    say('Загружаю карту: 11 МБ, один раз…');
    const tap = ({ x, y, ship, who }: Spot): void => {
      const way = cut;
      cut = null;
      if (way) {
        flight.hold(0);
        return head(way);
      }
      const before = calls;
      onCell(x, y, ship ?? undefined, who ?? undefined, farAt(x, y));
      // Карточка могла вырасти и закрыть клетку. Очередь уже увела карту к следующему — не возвращать.
      if (calls === before) focus(who?.x ?? x, who?.y ?? y, true);
    };
    atlasMap(tap, hover, follow).then((ready) => {
      // Пока карта грузилась, экран могли сменить: канвы уже у другого.
      if (!root.contains(canvases)) return;
      map = ready;
      draw();
    }, failed);
  }
  // Телефон может отобрать у карты видеопамять, пока игра в фоне.
  canvases.firstElementChild!.addEventListener('webglcontextlost', () => say('Браузер выгрузил карту из памяти. Партия сохранена.', button('Открыть заново', () => location.reload())));
  load();

  return {
    root,
    mini: mini.root,
    zoom(factor) {
      const goal = flight.stop();
      if (goal) map?.camera((at = goal));
      map?.zoomBy(factor);
    },
    home() {
      if (!home) return;
      if (placed && land !== null) scale(land / bound().cell);
      land = null;
      focus(home.x, home.y);
    },
    focus,
    menu(next) {
      menu?.root.remove();
      menu = next;
      hung = null;
      if (menu) root.append(menu.root);
      hang();
    },
    hint(text) {
      root.querySelector('.maphint')?.remove();
      const note = el('p', { className: 'maphint', role: 'status', textContent: text });
      note.style.top = `${lidOf() + 12}px`;
      note.onanimationend = () => note.remove();
      root.append(note);
    },
    mark(next) {
      const changed = (Object.keys(next) as (keyof Marks)[]).filter((name) => !sameMark(marks[name], next[name]));
      marks = { ...marks, ...next };
      if (changed.some((name) => RINGS.includes(name))) stale.rings = true;
      if (changed.some((name) => CREW.includes(name))) stale.crew = true;
      if (changed.some((name) => !ASIDE.includes(name))) stale.pens = true;
      if (map && bare && last && changed.includes('sleeping')) showBoard(map, bare, last);
      aimed = hung = null;
      later();
      rescale();
    },
    show(game, me, draft) {
      const same = last?.game === game && last.me === me;
      last = { game, me };
      const marks = draftMarks(seenOf(last), me, draft);
      if (same && JSON.stringify(marks) === JSON.stringify(planned)) return;
      const before = planned;
      planned = marks;
      if (same && map && bare) {
        flight.hold(PAUSE);
        showBoard(map, bare, last);
        ride(map, before);
        hung = null;
        later();
      }
      else draw();
    },
  };
}
