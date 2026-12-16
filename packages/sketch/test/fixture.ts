// Маленькая карта, на которой есть каждый слой снимка `board`.
import type { BoardView, Grid } from '@imp/rules';

export const GRID: Grid = {
  version: 1, layout: 'staggered', w: 6, h: 5, seed: 7,
  cells: ['~~gF.~', '~.gFMb', '~hp.wr', '~sbM.~', '~~utcn'],
  provinces: ['001110', '011122', '011222', '033220', '003330'],
  rivers: [[[4, 1], [3, 1], [2, 1], [1, 1], [0, 1]]],
};

export const BOARD: BoardView = {
  hidden: ['4,4', '5,4'],
  levels: { '2,0': 2, '3,1': 4, '2,2': 1 },
  towns: [
    { x: 1, y: 1, type: 'capital', name: 'Lisbon', province: 1 },
    { x: 4, y: 2, type: 'town', name: 'Porto', province: 2, upgraded: true },
    { x: 2, y: 3, type: 'capital', name: 'Tangier', province: 3 },
  ],
  roads: [[1, 1, 2, 1], [2, 1, 3, 1], [3, 1, 3, 2], [3, 2, 4, 2]],
  rails: [[1, 1, 2, 1]],
  ports: [{ x: 4, y: 2 }],
  forts: [{ x: 1, y: 1, level: 2 }, { x: 4, y: 2, level: 1 }],
  armies: [{ x: 1, y: 1, owner: 'portugal', size: 3 }, { x: 2, y: 3, owner: 'morocco', size: 4 }],
  fleets: [{ x: 1, y: 1, owner: 'portugal', size: 2 }, { x: 0, y: 3, owner: 'portugal', size: 1 }, { x: 0, y: 3, owner: 'spain', size: 5 }],
  units: [{ x: 2, y: 1, owner: 'portugal', kind: 'builder' }, { x: 3, y: 2, owner: 'portugal', kind: 'engineer' }, { x: 3, y: 2, owner: 'spain', kind: 'merchant' }, { x: 5, y: 1, owner: 'portugal', kind: 'explorer' }],
  owners: { 1: 'portugal', 2: 'spain', 3: 'morocco' },
  colonies: { morocco: 'spain' },
  lots: [{ x: 1, y: 3, owner: 'portugal' }],
  deposits: { '4,1': 'iron', '5,1': 'coal', '3,3': 'gold' },
  works: [{ x: 3, y: 2, kind: 'road', turnsLeft: 2 }],
};
