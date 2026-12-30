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

/** Сигнальный огонь тревоги: железная корзина на треноге, пламя и дым. */
export const BEACON = shade(9, 3, 0.5) + '<circle cy="-24" r="19" fill="#ff7a1f" opacity=".28"/><circle cy="-24" r="11" fill="#ffb347" opacity=".4"/>'
  + `<g transform="translate(0 -27)">${SMOKE}</g>`
  + `<g stroke-linecap="round" fill="none"><path d="M-6.500 0L-1.500 -17M6.500 0L1.500 -17M0 -1V-17" stroke="${INK}" stroke-width="2.800"/><path d="M-6.500 0L-1.500 -17M6.500 0L1.500 -17M0 -1V-17" stroke="#8a5a2c" stroke-width="1.500"/></g>`
  + `<path d="M0 -38C2 -33 7 -31 6 -25C5.500 -21 3 -19 0 -19S-5.500 -21 -6 -25C-6.300 -29 -3 -30 -3.500 -34C-1.500 -33 -.5 -35 0 -38Z" fill="#e2461b" stroke="${INK}" stroke-width=".7"/><path d="M.5 -32C1.500 -29 4 -27.500 3.300 -23.500C3 -21 1.500 -20 0 -20S-3.300 -21.500 -3 -24.500C-2.800 -27 -.5 -28 .5 -32Z" fill="#ffc53d"/>`
  + `<path d="M-6 -21.500H6L4 -16.500H-4Z" fill="#3a3330" stroke="${INK}" stroke-width=".9"/><path d="M-2.200 -21.500L-1.500 -16.500M2.200 -21.500L1.500 -16.500" stroke="#7a6f68" stroke-width=".7"/>`;

/** Якорь: чужие корабли встали под высадку. */
export const ANCHOR = [[INK, 5.4], ['#e9dcc0', 2.6]].map(([color, width]) => `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"><circle cy="-17" r="2.6"/><path d="M0 -14.400V1M-5 -11H5M-8.500 -6C-8 -1 -4 1 0 1S8 -1 8.500 -6"/></g>`).join('');

/** Флаг врага на древке, воткнутый в землю; своего рисунка у флага нет — ничего. */
export const flagpole = (href: string | null, x: number, y: number): string =>
  !href ? '' : `<g transform="translate(${x} ${y})"><path d="M0 0V-25" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"/><path d="M0 0V-25" stroke="#a5743f" stroke-width="1.300" stroke-linecap="round"/><circle cy="-25.500" r="1.400" fill="#d9a441" stroke="${INK}" stroke-width=".5"/><image href="${href}" x="1" y="-24.500" width="16.500" height="11" preserveAspectRatio="none"/><path d="M1 -24.500h16.500v11h-16.500z" fill="none" stroke="${INK}" stroke-width=".7"/></g>`;
