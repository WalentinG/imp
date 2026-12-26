// `changes` контракта (docs/board-contract.md, раздел 5): одна операция — одна правка слоёв мира.
import type { Change } from '@imp/rules';
import { setBuilding, setCity, setFort, setPort, setRoad, type World } from './world.ts';

type Owned = { x: number; y: number; owner: string };

/** Убирает запись этого владельца на клетке и ставит новую, если она есть. */
function put<T extends Owned>(list: T[], x: number, y: number, owner: string, item: T | null): T[] {
  const rest = list.filter((old) => old.x !== x || old.y !== y || old.owner !== owner);
  return item ? [...rest, item] : rest;
}

function set<T>(record: Record<string, T>, key: string | number, value: T | null): void {
  if (value === null) delete record[key];
  else record[key] = value;
}

/** Неизвестную операцию пропускает и не падает (раздел 7). */
export function applyChange(world: World, change: Change): void {
  const b = world.board;
  const c = change as Change | { op: 'другое' };
  switch (c.op) {
    case 'hide':
      b.hidden = [...b.hidden.filter((key) => key !== `${c.x},${c.y}`), `${c.x},${c.y}`];
      // Город из сетки на закрытой клетке виден быть не должен.
      setCity(world, c.x, c.y, null);
      break;
    case 'reveal': b.hidden = b.hidden.filter((key) => key !== `${c.x},${c.y}`); break;
    case 'owner': set(b.owners, c.province, c.owner); break;
    case 'colony': set(b.colonies, c.tribe, c.owner); break;
    case 'lot': b.lots = b.lots.filter((lot) => lot.x !== c.x || lot.y !== c.y).concat(c.owner ? [{ x: c.x, y: c.y, owner: c.owner }] : []); break;
    case 'level': setBuilding(world, c.x, c.y, c.level); break;
    case 'town': setCity(world, c.x, c.y, c.town); break;
    case 'road': setRoad(world, c.x, c.y, c.u, c.v, c.on); break;
    case 'rail': setRoad(world, c.x, c.y, c.u, c.v, c.on, true); break;
    case 'port': setPort(world, c.x, c.y, c.on); break;
    case 'fort': setFort(world, c.x, c.y, c.on, c.level); break;
    case 'army': b.armies = put(b.armies, c.x, c.y, c.owner, c.size > 0 ? { x: c.x, y: c.y, owner: c.owner, size: c.size } : null); break;
    case 'fleet': b.fleets = put(b.fleets, c.x, c.y, c.owner, c.size > 0 ? { x: c.x, y: c.y, owner: c.owner, size: c.size } : null); break;
    case 'deposit': set(b.deposits, `${c.x},${c.y}`, c.kind); break;
    case 'unit': b.units = c.kind ? [...b.units, { x: c.x, y: c.y, owner: c.owner, kind: c.kind }] : put(b.units, c.x, c.y, c.owner, null); break;
    case 'work': b.works = c.turnsLeft > 0 ? [...b.works, { x: c.x, y: c.y, kind: c.kind, turnsLeft: c.turnsLeft }] : b.works.filter((work) => work.x !== c.x || work.y !== c.y); break;
    default: break;
  }
}

export function applyChanges(world: World, changes: readonly Change[]): void {
  for (const change of changes) applyChange(world, change);
}
