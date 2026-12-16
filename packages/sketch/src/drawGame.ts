// Игровые слои снимка `board`: всё, что стоит на карте, — схематичными знаками.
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
  const mark = town.type === 'capital'
    ? `<rect x="12" y="12" width="16" height="16" fill="#fff" stroke="#111" stroke-width="2"/><rect x="16" y="16" width="8" height="8" fill="${color}"/>`
    : `<circle cx="20" cy="20" r="6.5" fill="#fff" stroke="#111" stroke-width="2"/><circle cx="20" cy="20" r="3" fill="${color}"/>`;
  // Улучшенный город — второе кольцо.
  return inCell(scene, town.x, town.y, (town.upgraded ? '<circle cx="20" cy="20" r="11.5" fill="none" stroke="#111" stroke-width="1.5"/>' : '') + mark);
}

const ANCHOR = '<circle cx="31" cy="31" r="7" fill="#fff" stroke="#123a63"/><path d="M31 27.5V35M27 32q0 3 4 3t4-3M28.5 29.5h5" fill="none" stroke="#123a63" stroke-width="1.5" stroke-linecap="round"/><circle cx="31" cy="26.5" r="1.2" fill="#123a63"/>';

export function drawGame(scene: Scene): string {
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
    // Уровень постройки — столько же точек внизу клетки.
    layer('levels', each(byKey(board.levels), ({ value }) => Array.from({ length: value }, (_, i) => `<rect x="${n(20 - value * 3 + i * 6 + 0.5)}" y="31" width="5" height="5" fill="#5b3a1a" stroke="#fff" stroke-width="0.8"/>`).join(''))) +
    layer('deposits', each(byKey(board.deposits), ({ value }) => {
      const [color, sign, name] = DEPOSITS[value] ?? ['#666', '?', value];
      return titled(name, `<circle cx="33" cy="7.5" r="6.5" fill="${color}" stroke="#fff"/>` + label(sign, 33, 10, 6.5, '#fff', color));
    })) +
    layer('towns', sorted(board.towns).map((town) => drawTown(scene, town)).join('')) +
    layer('ports', each(board.ports, () => titled('порт', ANCHOR))) +
    layer('forts', each(board.forts, (fort) => titled(`форт, уровень ${fort.level}`, '<path d="M1 1h10v6q0 5-5 7q-5-2-5-7z" fill="#444" stroke="#fff"/>' + label(fort.level, 6, 10, 7)))) +
    layer('works', each(board.works, (work) => titled(`${WORKS[work.kind] ?? work.kind}: осталось ходов ${work.turnsLeft}`, '<rect x="2" y="29" width="13" height="9" rx="2" fill="#ff8a00" stroke="#fff"/>' + label(work.turnsLeft, 8.5, 36.5, 7.5)))) +
    layer('units', each(board.units, (unit, i) => {
      const [sign, name] = UNITS[unit.kind] ?? ['?', unit.kind];
      return titled(`${name}, ${unit.owner}`, `<circle cx="${7.5 + i * 12}" cy="22" r="6" fill="${scene.color(unit.owner)}" stroke="#fff" stroke-width="1.5"/>` + label(sign, 7.5 + i * 12, 24.8, 7.5));
    })) +
    layer('armies', each(board.armies, (army, i) => titled(`полков: ${army.size}, ${army.owner}`,
      `<path d="M28 ${20 + i * 10}v12" stroke="#111" stroke-width="1.5"/><rect x="28" y="${20 + i * 10}" width="11" height="9" fill="${scene.color(army.owner)}" stroke="#111"/>` + label(army.size, 33.5, 27.5 + i * 10, 7.5)))) +
    // В море корабли стоят посреди клетки, дома — в углу клетки столицы.
    layer('fleets', each(board.fleets, (fleet, i) => titled(`кораблей: ${fleet.size}, ${fleet.owner}`,
      `<g transform="translate(${isSea(fleet.x, fleet.y) ? `${12 + (i % 2) * 17} ${14 + Math.floor(i / 2) * 17}` : `${31 - i * 17} 9`})"><path d="M-8 2h16l-3 5h-10z" fill="${scene.color(fleet.owner)}" stroke="#111"/><path d="M0 2V-8l6 8z" fill="#fff" stroke="#111"/>${label(fleet.size, 0, 7.5, 6.5)}</g>`)))
  );
}
