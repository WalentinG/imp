// Занятые места на карте. Этап получает занятость от предыдущих этапов только для чтения
// и заводит свой слой поверх: чужие данные не меняются.
// Сетка с ячейкой в одну клетку карты: радиусы меньше клетки, поэтому хватает соседних ячеек.

export class Occupied {
  private readonly cells: number[][] = [];
  private readonly w: number;
  /** Сколько мест занято в этом слое (без родительских). */
  count = 0;

  constructor(private readonly cols: number, private readonly rows: number, private readonly parent?: Occupied) {
    this.w = cols + 2;
    for (let i = 0; i < (cols + 2) * (rows + 2); i++) this.cells.push([]);
  }

  /** Новый слой поверх этого. */
  layer(): Occupied { return new Occupied(this.cols, this.rows, this); }

  add(x: number, z: number, r: number): void {
    this.cells[(Math.floor(z) + 1) * this.w + Math.floor(x) + 1].push(x, z, r);
    this.count++;
  }

  /** Свободно ли место радиуса r (r меньше клетки). По вертикали области сжаты в полтора раза: объекты перекрываются по высоте. */
  free(x: number, z: number, r: number): boolean {
    const cx = Math.floor(x) + 1, cz = Math.floor(z) + 1;
    for (let j = cz - 1; j <= cz + 1; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        const cell = this.cells[j * this.w + i];
        for (let k = 0; k < cell.length; k += 3) {
          const dx = x - cell[k], dz = (z - cell[k + 1]) * 1.5, q = Math.max(r, cell[k + 2]);
          if (dx * dx + dz * dz < q * q) return false;
        }
      }
    return this.parent ? this.parent.free(x, z, r) : true;
  }
}
