// Предметы на карте. Начало координат на земле или у ватерлинии, клетка — 40.
const INK = '#23170c';
const picture = (name: string, width: number, height: number, bottom: number, x = 0): string =>
  `<image href="art/map/thing-${name}.webp" x="${x - width / 2}" y="${bottom - height}" width="${width}" height="${height}" preserveAspectRatio="none"/>`;
const shade = (rx: number, ry: number, y: number, fill = '#1c1208'): string =>
  `<ellipse cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity=".32"/>`;

// Дым движется независимо от огня (анимация app-smoke).
const SMOKE = `<g class="app-smoke" opacity=".84">${picture('smoke', 15, 23, -4, 5)}</g>`;

/** Место под порт. */
export const PIER = shade(11, 3, 0.6) + picture('pier', 21, 17, 2);
/** Пустой шурф после разведки. */
export const PIT = shade(9.5, 3.2, 0.8) + picture('pit', 19, 15, 3.5);
/** Поле боя и обломки после морского сражения. */
export const FIELD = shade(14, 4.2, 0.5) + SMOKE + picture('field', 29, 21, 4);
export const WRECK = shade(13, 3.6, 1, '#0a2230') + SMOKE + picture('wreck', 26, 22, 5);
/** Перехваченный груз. */
export const CARGO = shade(12, 3.4, 1, '#0a2230') + picture('cargo', 23, 13.5, 3.5);

/** Брошенный якорь (`scripts/anchor-art.py`): начало координат — кольцо, к нему идёт канат. */
export const ANCHOR = picture('anchor', 26, 26, 22.4, -3.2);

/** Якорный канат от носа к кольцу, чуть провис; светлые штрихи — витки. */
export function cable([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], k: number): string {
  const d = `M${ax} ${ay}Q${ax + 0.6 * k} ${(ay + by) / 2 + k} ${bx} ${by}`;
  const line = (color: string, width: number, more = ''): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width * k}" stroke-linecap="round"${more}/>`;
  return line(INK, 1.35) + line('#a07a48', 0.85) + line('#dcc08c', 0.5, ` stroke-dasharray="${0.5 * k} ${1.1 * k}"`);
}

/** Флаг врага на древке, воткнутый в землю; своего рисунка у флага нет — ничего. */
export const flagpole = (href: string | null, x: number, y: number): string =>
  !href ? '' : `<g transform="translate(${x} ${y})"><path d="M0 0V-25" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"/><path d="M0 0V-25" stroke="#a5743f" stroke-width="1.300" stroke-linecap="round"/><circle cy="-25.500" r="1.400" fill="#d9a441" stroke="${INK}" stroke-width=".5"/><image href="${href}" x="1" y="-24.500" width="16.500" height="11" preserveAspectRatio="none"/><path d="M1 -24.500h16.500v11h-16.500z" fill="none" stroke="${INK}" stroke-width=".7"/></g>`;
