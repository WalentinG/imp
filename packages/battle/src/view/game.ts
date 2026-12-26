// Бой на экране: чей ход, что выбрано, касания и клавиши, ход компьютера.
import { act, attackKind, blow, canMove, canShell, charges, makeBattle, neighbors, pathTo, place, reachOf, riposte, sees, specOf, spread, think, unitAt, zone, type Action, type Battle, type Happening, type Plan, type Side, type Unit } from '../core/index.ts';
import { makeHud, unitName } from './hud.ts';
import { cellUnder } from './layout.ts';
import { GROUND, POWER } from './names.ts';
import { HELP, resultHtml } from './result.ts';
import { makeScene } from './scene.ts';
import { audio, sound, wakeSound } from './sound.ts';

export interface Match {
  readonly plan: Plan;
  readonly powers: readonly [string, string];
  /** Кто ведёт сторону: человек или компьютер. */
  readonly human: readonly [boolean, boolean];
  /** Человек расставляет полки сам. */
  readonly deploy: boolean;
}

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const SPEEDS = [1, 2, 4];

export function startBattle(host: HTMLElement, match: Match, onExit: () => void): void {
  const b: Battle = makeBattle(match.plan);
  const hud = makeHud(host);
  const colors = [POWER[match.powers[0]]!.color, POWER[match.powers[1]]!.color] as const;
  const scene = makeScene(hud.canvas, b, colors, match.plan.seed, match.plan.land === 'crops');
  const marks = scene.marks;
  let busy = false, locked = false, speed = 0, closed = false;
  /** Сторона, которая сейчас расставляется; null — бой идёт. */
  let deploying: Side | null = null;
  const me: Side | null = match.human[0] !== match.human[1] ? (match.human[0] ? 0 : 1) : null;
  const where = b.fort ? `Штурм форта ${POWER[match.powers[1]]!.of}` : `Поле боя · оборона ${POWER[match.powers[1]]!.of}`;
  hud.title(`${POWER[match.powers[0]]!.name} атакует — ${where}`);

  const humanNow = (): boolean => !b.over && deploying === null && match.human[b.side] && !locked && !busy;
  const sel = (): Unit | null => (marks.selected === null ? null : b.units[marks.selected]!);
  const ready = (u: Unit): boolean => u.side === b.side && u.fate === 'ok' && !u.done;

  /** Откуда ударить врага, до которого надо дойти: с разгона, если выйдет, иначе ближайшая клетка. */
  function approach(u: Unit, e: Unit): { cell: number; path: number[] } | null {
    const s = specOf(b, u);
    if (!canMove(b, u) || e.gun || s.melee <= 0 || s.arm === 'general') return null;
    const reach = reachOf(b, u);
    let best: { cell: number; path: number[]; score: number } | null = null;
    for (const cell of neighbors(b.w, b.h, e.at)) {
      if (!reach.cost.has(cell) || cell === u.at) continue;
      const path = pathTo(reach, cell);
      const score = (charges(b, u, e, path.length) ? 100 : 0) - reach.cost.get(cell)!;
      if (!best || score > best.score) best = { cell, path, score };
    }
    return best;
  }

  function refresh(): void {
    marks.dots.clear(); marks.targets.clear(); marks.shell.clear(); marks.zone = [];
    const u = sel();
    if (deploying !== null) marks.zone = zone(b, deploying).filter((cell) => !b.units.some((x) => x.at === cell));
    else if (u && humanNow() && ready(u)) {
      const foes = b.units.filter((e) => e.side !== u.side && e.fate === 'ok');
      if (canMove(b, u)) for (const cell of reachOf(b, u).cost.keys()) if (cell !== u.at) marks.dots.set(cell, foes.some((e) => sees(b, e, { ...u, at: cell }, e.at, cell)));
      for (const e of b.units) {
        if (e.side === u.side || (e.fate !== 'ok' && e.fate !== 'broken')) continue;
        const how = attackKind(b, u, e) ?? (approach(u, e) ? 'melee' : null);
        if (how) marks.targets.set(e.id, how);
      }
      b.ground.forEach((g, cell) => { if (g === 'wall' && canShell(b, u, cell)) marks.shell.add(cell); });
    }
    const human = humanNow();
    hud.unit(b, u);
    hud.turn(deploying !== null ? 'Расстановка' : `Ход ${Math.min(b.turn, b.limit)} из ${b.limit}`);
    hud.crest(match.powers[deploying ?? b.side]);
    hud.set('next', { off: !human }); hud.set('done', { off: !human || !u }); hud.set('auto', { off: !human || !u });
    hud.set('retreat', { off: !human }); hud.set('lock', { lit: locked, off: deploying !== null || !match.human[b.side] || !!b.over });
    hud.set('end', { off: deploying === null && !human, text: deploying !== null ? 'К бою!' : 'Конец хода' });
    if (deploying !== null) hud.hot('Коснитесь своего полка, потом зелёной точки. Готово — «К бою!»');
    else if (human && marks.hover < 0) hud.hot(u ? 'Зелёная точка — перейти, прицел или сабли над врагом — ударить.' : 'Выберите полк.');
    else if (!human && !b.over) hud.hot(locked ? 'Бой ведёт компьютер. Замок вернёт его вам.' : `Ходит ${POWER[match.powers[b.side]]!.name}…`);
  }

  function selectNext(): void {
    const list = b.units.filter(ready);
    const from = marks.selected ?? -1;
    marks.selected = (list.find((u) => u.id > from) ?? list[0])?.id ?? null;
  }

  async function show(happenings: readonly Happening[]): Promise<void> {
    const turn = happenings.find((h) => h.type === 'turn');
    const rest = happenings.filter((h) => h.type !== 'turn' && h.type !== 'over');
    const at = turn ? happenings.indexOf(turn) : -1;
    await scene.play(turn ? happenings.slice(0, at).filter((h) => h.type !== 'over') : rest);
    if (turn && turn.type === 'turn') {
      marks.selected = null; refresh();
      scene.banner(`Ход ${turn.turn}`, `${POWER[match.powers[turn.side]]!.name} · ${turn.side === 0 ? 'атака' : 'оборона'}`);
      sound('drum', 0.5);
      await wait(700 / scene.speed);
      await scene.play(happenings.slice(at + 1).filter((h) => h.type !== 'over'));
    }
  }

  async function order(action: Action): Promise<boolean> {
    busy = true; refresh();
    const happenings = act(b, action);
    await show(happenings);
    busy = false;
    return happenings.length > 0;
  }

  /** Идёт, пока ходит компьютер; человеку отдаёт управление и выходит. */
  async function pump(): Promise<void> {
    while (!closed && !b.over && (!match.human[b.side] || locked)) {
      await order(think(b));
      await wait(60 / scene.speed);
    }
    if (closed) return;
    if (b.over) return finish();
    const u = sel();
    if (!u || !ready(u)) selectNext();
    if (marks.selected === null) { await order({ type: 'endTurn' }); return pump(); }
    refresh();
  }

  async function finish(): Promise<void> {
    marks.selected = null; refresh();
    const won = me === null || b.over!.winner === me;
    scene.banner(b.over!.winner === 0 ? 'Область взята' : 'Атака отбита');
    sound(won ? 'victory' : 'horn');
    await wait(1500);
    if (closed) return;
    hud.hot('Бой окончен.');
    hud.sheet.innerHTML = resultHtml(b, match.powers, me);
    hud.sheet.hidden = false;
  }

  async function tap(cell: number): Promise<void> {
    wakeSound();
    if (cell < 0 || busy) return;
    const x = unitAt(b, cell), u = sel();
    if (deploying !== null) {
      if (x && x.side === deploying && !x.gun) marks.selected = x.id;
      else if (u && place(b, u.id, cell)) { scene.sync(); sound('steps', 0.4); }
      return refresh();
    }
    if (!humanNow()) return;
    if (x && x.side === b.side) {
      if (u && x === u && specOf(b, u).arm === 'general' && ready(u) && !u.acted) await order({ type: 'rally', unit: u.id });
      else if (ready(x)) { marks.selected = x.id; return refresh(); }
      else return;
    } else if (!u || !ready(u)) return;
    else if (x && marks.targets.has(x.id)) {
      if (!attackKind(b, u, x)) {
        const way = approach(u, x);
        if (way) await order({ type: 'move', unit: u.id, to: way.cell });
      }
      if (u.fate === 'ok' && attackKind(b, u, x)) await order({ type: 'attack', unit: u.id, target: x.id });
    } else if (marks.dots.has(cell)) await order({ type: 'move', unit: u.id, to: cell });
    else if (marks.shell.has(cell)) await order({ type: 'shell', unit: u.id, cell });
    else return;
    return pump();
  }

  /** Строка подсказки: что под курсором и чем кончится удар. */
  function describe(cell: number): string {
    if (cell < 0) return '';
    const x = unitAt(b, cell), u = sel();
    if (!x) {
      if (b.ground[cell] === 'wall') return `${GROUND.wall} · прочность ${b.wallHp[cell]}${marks.shell.has(cell) ? ' · артиллерия может бить по ней' : ''}`;
      return `${GROUND[b.ground[cell]!]}${marks.dots.has(cell) ? (marks.dots.get(cell) ? ' · под огнём врага' : ' · сюда можно дойти') : ''}`;
    }
    const s = specOf(b, x);
    let text = `${unitName(b, x)} · огонь ${s.fire}, удар ${s.melee}, броня ${s.armor}`;
    if (u && humanNow() && marks.targets.has(x.id)) {
      const now = attackKind(b, u, x), way = now ? null : approach(u, x);
      const how = now ?? 'melee', run = way ? way.path.length : u.moved;
      const ghost = way ? { ...u, at: way.cell } : u;
      const [lo, hi] = spread(blow(b, ghost, x, how, ghost.at, run));
      const [blo, bhi] = spread(how === 'melee' ? riposte(b, ghost, x) : 0);
      text = `${unitName(b, x)}: ${how === 'fire' ? 'выстрел' : way ? 'подойти и ударить' : 'рукопашная'} снимет ${lo}–${hi}${how === 'melee' ? (bhi ? `, в ответ ${blo}–${bhi}` : ', без ответа') : ''}${how === 'melee' && charges(b, ghost, x, run) ? ' · с разгона' : ''}`;
    } else if (x.side === b.side && x === u && s.arm === 'general') text = 'Генерал: коснитесь ещё раз — вернёт дух соседям';
    else if (x.reserved > 0) text += ' · сберёг огонь';
    return text;
  }

  const point = (e: PointerEvent): number => {
    const box = hud.canvas.getBoundingClientRect();
    return cellUnder(((e.clientX - box.left) * hud.canvas.width) / box.width, ((e.clientY - box.top) * hud.canvas.height) / box.height);
  };
  hud.canvas.addEventListener('pointermove', (e) => {
    const cell = point(e);
    if (cell === marks.hover) return;
    marks.hover = cell;
    if (deploying === null && (humanNow() || b.over)) hud.hot(describe(cell));
    const x = cell >= 0 ? unitAt(b, cell) : undefined;
    hud.unit(b, x ?? sel());
    hud.canvas.style.cursor = !humanNow() && deploying === null ? 'default' : x && marks.targets.has(x.id) ? 'crosshair' : marks.dots.has(cell) || marks.zone.includes(cell) || marks.shell.has(cell) || (x && x.side === (deploying ?? b.side)) ? 'pointer' : 'default';
  });
  hud.canvas.addEventListener('pointerleave', () => { marks.hover = -1; });
  hud.canvas.addEventListener('pointerup', (e) => { const cell = point(e); marks.hover = cell; if (deploying === null && humanNow()) hud.hot(describe(cell)); void tap(cell); });

  async function press(name: string): Promise<void> {
    wakeSound();
    const u = sel();
    if (name === 'exit') { closed = true; scene.stop(); return onExit(); }
    if (name === 'again') { closed = true; scene.stop(); return startBattle(host, match, onExit); }
    if (name === 'close') { hud.sheet.hidden = true; return; }
    if (name === 'help') { hud.sheet.innerHTML = HELP; hud.sheet.hidden = false; return; }
    if (name === 'sound') { audio.on = !audio.on; return hud.set('sound', { lit: !audio.on }); }
    if (name === 'speed') { speed = (speed + 1) % SPEEDS.length; scene.speed = SPEEDS[speed]!; return hud.set('speed', { text: `×${SPEEDS[speed]}` }); }
    if (name === 'lock' && deploying === null && match.human[b.side]) { locked = !locked; refresh(); if (locked && !busy) void pump(); return; }
    if (name === 'end' && deploying !== null) {
      // Вторая сторона расставляется следом, если её тоже ведёт человек.
      deploying = deploying === 0 && match.human[1] ? 1 : null;
      marks.selected = null; scene.sync();
      if (deploying === null) begin(); else refresh();
      return;
    }
    if (!humanNow()) return;
    if (name === 'next') { selectNext(); return refresh(); }
    if (name === 'retreat') {
      hud.sheet.innerHTML = `<div class="bt-paper bt-ask"><h2>Отступить?</h2><p>Всё войско уйдёт с поля, бой будет проигран. Полки останутся целы.</p><div class="bt-row"><button class="bt-go" data-do="flee">Отступить</button><button class="bt-go plain" data-do="close">Биться дальше</button></div></div>`;
      hud.sheet.hidden = false; return;
    }
    if (name === 'flee') { hud.sheet.hidden = true; await order({ type: 'retreat' }); return pump(); }
    if (name === 'end') { await order({ type: 'endTurn' }); return pump(); }
    if (!u) return;
    if (name === 'done') { await order({ type: 'done', unit: u.id }); return pump(); }
    if (name === 'auto') {
      // Полк доигрывает ход сам: идёт, бьёт и встаёт.
      for (let i = 0; i < 4 && ready(u) && !b.over; i++) await order(think(b, u.id));
      return pump();
    }
  }
  hud.root.addEventListener('click', (e) => { const name = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do; if (name) void press(name); });
  const keys = (e: KeyboardEvent): void => {
    if (closed) return removeEventListener('keydown', keys);
    const name = e.code === 'Space' ? 'next' : e.code === 'KeyD' ? 'done' : e.code === 'KeyE' ? 'end' : e.code === 'KeyA' ? 'auto' : '';
    if (name) { e.preventDefault(); void press(name); }
  };
  addEventListener('keydown', keys);

  // Для проверки из консоли и из снимков экрана.
  (globalThis as { impBattle?: unknown }).impBattle = { b, tap, marks };

  function begin(): void {
    scene.banner('К бою!', `${POWER[match.powers[0]]!.name} атакует`);
    sound('drum');
    refresh();
    void pump();
  }

  deploying = match.deploy ? (match.human[0] ? 0 : match.human[1] ? 1 : null) : null;
  if (deploying === null) begin(); else refresh();
}
