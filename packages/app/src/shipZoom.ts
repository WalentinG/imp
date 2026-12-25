// Масштаб под выбранного: корабль ходит далеко — карта чуть дальше, отряд и полк — прежний масштаб. DOM здесь нет.
/** Во сколько раз корабль отдаляет карту. */
const AWAY = 0.72;
/** Мельче этой клетки карта рисует корабли простыми знаками: дальше выбор не отдаляет. */
const LEAST = 33;

/** Сторона клетки для выбранного `kind` (`fleet` — корабли) и та, что вернётся отряду. `land` — она же до корабля; `null` — карта не отдалена. */
export function zoomFor(kind: string, cell: number, land: number | null): { cell: number; land: number | null } {
  if (kind !== 'fleet') return { cell: land ?? cell, land: null };
  // Другой корабль: масштаб, который игрок поправил сам, не трогаем.
  if (land !== null) return { cell, land };
  return { cell: Math.min(cell, Math.max(LEAST, cell * AWAY)), land: cell };
}
