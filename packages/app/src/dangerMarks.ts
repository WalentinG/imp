// Что враг может взять этим ходом: область заштрихована красным; почти наверняка падёт — гуще, и у города горит сигнальный огонь. Ответ тот же, что на листе «Перед концом хода» (`threats.ts`), с приказами черновика: послал полки — отметка ушла. DOM нет.
import type { Point } from './forceOrders.ts';
import { seenOf } from './draft.ts';
import { BEACON } from './mapThings.ts';
import type { Party } from './party.ts';
import { fateWord, type Threat } from './threats.ts';
import { hiddenCells } from './unknown.ts';

export interface Danger {
  readonly cells: readonly Point[];
  /** Город; закрыт — огня нет. */
  readonly town: Point | undefined;
  /** «Не устоит», а не «может пасть». */
  readonly grave: boolean;
}

/** По отметке на область; `danger` — ответ `threats`, самое опасное первым. */
export function dangersOf(party: Party, danger: readonly Threat[]): Danger[] {
  const seen = seenOf(party);
  const hidden = hiddenCells(seen, party.me);
  const weak = danger.filter((t, i) => t.falls && danger.findIndex((o) => o.province === t.province) === i);
  return weak.map((t) => ({
    cells: seen.board.provinces.get(t.province)!.cells.filter((id) => !hidden.has(id)).map((id) => ({ x: seen.board.cells[id]!.x, y: seen.board.cells[id]!.y })),
    town: t.town,
    grave: fateWord(t) === 'Не устоит',
  }));
}

/** Штриховка — как на военных картах; у боёв (`battleMarks.ts`) заливка сплошная, там уже дрались. Контура нет: он двоился бы с линией фронта. `thing` ставит предмет на клетку. */
export function drawDangers(dangers: readonly Danger[], s: number, outline: (cells: readonly Point[]) => string, thing: (what: string, at: Point, name: string, size: number) => string): string {
  if (!dangers.length) return '';
  const hatch = `<pattern id="app-danger" width="${s * 0.26}" height="${s * 0.26}" patternUnits="userSpaceOnUse" patternTransform="scale(${1 / s}) rotate(45)"><path d="M0 0V${s * 0.26}" stroke="#d3261a" stroke-width="${s * 0.1}"/></pattern>`;
  return `<defs>${hatch}</defs>` + dangers.map(({ cells, grave }) => {
    const path = outline(cells);
    return path && `<g class="app-danger" transform="scale(${s})"><path d="${path}" fill="url(#app-danger)" fill-opacity="${grave ? 0.5 : 0.26}"/></g>`;
  }).join('') + dangers.map(({ town, grave }) => (town && grave ? thing(BEACON, { x: town.x - 1, y: town.y }, 'app-beacon', 1) : '')).join('');
}
