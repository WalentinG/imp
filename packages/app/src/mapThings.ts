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

/** Якорь: чужие корабли встали под высадку. */
export const ANCHOR = [[INK, 5.4], ['#e9dcc0', 2.6]].map(([color, width]) => `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"><circle cy="-17" r="2.6"/><path d="M0 -14.400V1M-5 -11H5M-8.500 -6C-8 -1 -4 1 0 1S8 -1 8.500 -6"/></g>`).join('');

/** Флаг врага на древке, воткнутый в землю; своего рисунка у флага нет — ничего. */
export const flagpole = (href: string | null, x: number, y: number): string =>
  !href ? '' : `<g transform="translate(${x} ${y})"><path d="M0 0V-25" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"/><path d="M0 0V-25" stroke="#a5743f" stroke-width="1.300" stroke-linecap="round"/><circle cy="-25.500" r="1.400" fill="#d9a441" stroke="${INK}" stroke-width=".5"/><image href="${href}" x="1" y="-24.500" width="16.500" height="11" preserveAspectRatio="none"/><path d="M1 -24.500h16.500v11h-16.500z" fill="none" stroke="${INK}" stroke-width=".7"/></g>`;
