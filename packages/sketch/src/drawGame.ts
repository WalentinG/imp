// Игровые слои снимка `board`: всё, что стоит на карте, — схематичными знаками.
import { badge, capitalFigure, farmstead, shipFigure, soldier, townFigure, unitFigure } from './figures.ts';
import { cellCenter } from './layout.ts';
import { inCell, label, layer, n, sorted, stacked, type Scene } from './scene.ts';
import { DEPOSITS, UNITS, WORKS } from './terrain.ts';

const cellOf = (key: string): { x: number; y: number } => ({ x: Number(key.split(',')[0]), y: Number(key.split(',')[1]) });
const byKey = <T>(record: Record<string, T>): { x: number; y: number; value: T }[] => sorted(Object.entries(record).map(([key, value]) => ({ ...cellOf(key), value })));
const titled = (title: string, body: string): string => `<g><title>${title}</title>${body}</g>`;

function sections(scene: Scene, list: readonly (readonly number[])[]): string {
  const sortedList = list.map(([x, y, u, v]) => (y! < v! || (y === v && x! <= u!) ? [x!, y!, u!, v!] : [u!, v!, x!, y!])).sort((a, b) => a[1]! - b[1]! || a[0]! - b[0]! || a[3]! - b[3]! || a[2]! - b[2]!);
  return sortedList.map(([x, y, u, v]) => {
    const [a, b] = [cellCenter(x!, y!), cellCenter(u!, v!)];
    return `M${n(a[0] * scene.s)} ${n(a[1] * scene.s)}L${n(b[0] * scene.s)} ${n(b[1] * scene.s)}`;
  }).join('');
}

function drawTown(scene: Scene, town: Scene['world']['board']['towns'][number]): string {
  const color = scene.color(scene.ownerOf(town.y * scene.world.land.w + town.x));
  // Улучшенный город — золотая звезда под домами.
  const star = town.upgraded ? '<path d="M20 30l1.800 3.500l3.900.5l-2.800 2.700l.7 3.800l-3.600-1.800l-3.600 1.800l.7-3.800l-2.800-2.700l3.900-.5z" fill="#ffc400" stroke="#2a2118" stroke-width="0.800"/>' : '';
  return inCell(scene, town.x, town.y, (town.type === 'capital' ? capitalFigure(color) : townFigure(color)) + star);
}

const ANCHOR = '<circle cx="31" cy="31" r="7" fill="#fff" stroke="#123a63"/><path d="M31 27.5V35M27 32q0 3 4 3t4-3M28.5 29.5h5" fill="none" stroke="#123a63" stroke-width="1.5" stroke-linecap="round"/><circle cx="31" cy="26.5" r="1.2" fill="#123a63"/>';

export function drawGame(scene: Scene, unitArt = unitFigure): string {
  const { board, land } = scene.world;
  const isSea = (x: number, y: number): boolean => land.codes[y * land.w + x] === '~';
  const line = (d: string, more: string): string => `<path d="${d}" fill="none" stroke-linecap="round" ${more}/>`;
  const roads = sections(scene, board.roads);
  const rails = sections(scene, board.rails);
  const w = scene.s / 40;
  const each = <T extends { x: number; y: number; owner?: string }>(list: readonly T[], draw: (item: T, index: number) => string): string =>
    stacked(list).map(([item, index]) => inCell(scene, item.x, item.y, draw(item, index))).join('');
  return (
    layer('roads', line(roads, `stroke="#fff" stroke-width="${n(5 * w)}"`) + line(roads, `stroke="#8a5a2b" stroke-width="${n(3 * w)}"`)) +
    layer('rails', line(rails, `stroke="#222" stroke-width="${n(4 * w)}"`) + line(rails, `stroke="#fff" stroke-width="${n(1.6 * w)}" stroke-dasharray="${n(3 * w)} ${n(3 * w)}"`)) +
    layer('lots', each(board.lots, (lot) => titled(`куплено: ${lot.owner}`, `<path d="M0 0h13L0 13z" fill="${scene.color(lot.owner)}" stroke="#fff"/>`))) +
    // Уровень постройки — столько же домиков в углу клетки.
    layer('levels', each(byKey(board.levels), ({ value }) => titled(`уровень ${value}`, farmstead(value)))) +
    layer('deposits', each(byKey(board.deposits), ({ value }) => {
      const [color, sign, name] = DEPOSITS[value] ?? ['#666', '?', value];
      return titled(name, `<circle cx="33" cy="7.5" r="6.5" fill="${color}" stroke="#fff"/>` + label(sign, 33, 10, 6.5, '#fff', color));
    })) +
    layer('towns', sorted(board.towns).map((town) => drawTown(scene, town)).join('')) +
    layer('ports', each(board.ports, () => titled('порт', ANCHOR))) +
    layer('forts', each(board.forts, (fort) => titled(`форт, уровень ${fort.level}`, '<path d="M1 1h10v6q0 5-5 7q-5-2-5-7z" fill="#444" stroke="#fff"/>' + label(fort.level, 6, 10, 7)))) +
    layer('works', each(board.works, (work) => titled(`${WORKS[work.kind] ?? work.kind}: осталось ходов ${work.turnsLeft}`, '<rect x="25" y="28" width="14" height="10" rx="2" fill="#ff8a00" stroke="#fff"/><path d="M27.500 36l4-4M30 30.500l3 3" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>' + label(work.turnsLeft, 35.5, 36, 7.5)))) +
    // Полки — справа, отряды — слева внизу, домашние корабли — в правом верхнем углу: на клетке столицы видно всех.
    layer('armies', each(board.armies, (army, i) => titled(`полков: ${army.size}, ${army.owner}`, `<g transform="translate(${27 - i * 7} 11) scale(0.8)">${soldier(scene.color(army.owner))}</g>` + badge(army.size, 36 - i * 7, 35, scene.color(army.owner))))) +
    layer('units', each(board.units, (unit, i) => titled(`${(UNITS[unit.kind] ?? ['', unit.kind])[1]}, ${unit.owner}`, `<g transform="translate(${-2 + i * 11} 11)">${unitArt(unit.kind, scene.color(unit.owner))}</g>`))) +
    layer('fleets', each(board.fleets, (fleet, i) => {
      const color = scene.color(fleet.owner);
      const body = isSea(fleet.x, fleet.y)
        ? `<g transform="translate(${2 + (i % 2) * 5} ${3 + i * 6})">${shipFigure(color)}</g>` + badge(fleet.size, 34 + (i % 2) * 5, 32 + i * 6, color)
        : `<g transform="translate(${22 - i * 18} -9) scale(0.65)">${shipFigure(color)}</g>` + badge(fleet.size, 41 - i * 18, 8, color, 4.5);
      return titled(`кораблей: ${fleet.size}, ${fleet.owner}`, body);
    }))
  );
}
