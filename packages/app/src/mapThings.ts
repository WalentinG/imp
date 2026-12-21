// Предметы на карте вместо значков: причальные сваи, пустой шурф, поле боя, обломки. Пока нарисованы кодом; что заменит картинка — `packages/atlas/PROMPTS.md`, «Предметы на карте».
// Строки SVG вокруг точки 0,0 на земле, клетка — 40.
const INK = '#23170c';
const shape = (d: string, fill: string, width = 0.7): string => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
const shade = (rx: number, ry: number, y = 0): string => `<ellipse cy="${y}" rx="${rx}" ry="${ry}" fill="#1c1208" opacity=".32"/>`;

/** Свая с верёвкой; `h` — высота. */
const pile = (x: number, y: number, h: number): string => shape(`M${x - 1.5} ${y}V${y - h}h3V${y}z`, '#7c5733') + `<path d="M${x - 0.9} ${y - 0.3}V${y - h + 0.6}" stroke="#b58a58" stroke-width=".8"/>` + `<path d="M${x - 1.6} ${y - h + 2.6}h3.2" stroke="#e2cd9c" stroke-width="1"/>`;
/** Здесь встанет порт: сваи и мостки у воды. */
export const PIER = shade(11, 3, 0.6) + pile(-7, -1.5, 8) + pile(5, -2.5, 8) + shape('M-9.500 -4.800L6.800 -6L9.500 -3.200L-7.500 -1.800z', '#a97c4a') + '<path d="M-5.500 -5L-3.300 -2.200M-1.500 -5.400L.9 -2.600M2.600 -5.700L5.100 -2.900" stroke="#5f3f20" stroke-width=".7"/>' + pile(-5, 1.200, 8.500) + pile(8, 0.300, 8.500);

/** Искали и пусто: неглубокая яма, отвал и брошенная лопата. */
export const PIT = shade(9.5, 3.200, 0.8) + shape('M-9.500 .6Q-7 -4.600 -2 -3.900T4 -1.600Q1 2.800 -5 2.500T-9.500 .6z', '#8d7350') + '<path d="M-8.300 0Q-6.500 -3.600 -2.500 -3.200L-3.500 -1.500Q-6.500 -1.600 -8.300 0z" fill="#b79a70"/>' + shape('M-2.500 .4Q2 -2.700 7.500 -.8Q9.500 1.300 5.500 2.700Q0 3.400 -2.500 .4z', '#33241a') + '<path d="M3 1L8.300 -8.300" stroke="#23170c" stroke-width="2.200" stroke-linecap="round"/><path d="M3 1L8.300 -8.300" stroke="#a5743f" stroke-width="1.200" stroke-linecap="round"/>' + shape('M1.200 .8L3.900 -.9L4.900 1L2.600 3.200z', '#87929b', 0.6);

/** Дым клубами; ветер относит его вправо. */
const SMOKE = '<g class="app-smoke"><circle cx="-4" cy="-9" r="4.600" fill="#5d5750" opacity=".6"/><circle cx="0" cy="-14" r="5.400" fill="#77706a" opacity=".55"/><circle cx="5" cy="-19.500" r="5.200" fill="#938c85" opacity=".42"/><circle cx="10.500" cy="-24" r="4.200" fill="#aca69f" opacity=".3"/></g>';
const FIRE = shape('M-7 -1Q-9.500 -5.500 -5.800 -9.500Q-5.500 -6.500 -3.800 -6Q-3.700 -9.500 -1.200 -11Q-1.700 -6.800 .3 -4.500Q1.200 -2 -.8 -.5z', '#e2711d', 0.5) + '<path d="M-5.800 -1.200Q-6.500 -4 -4.700 -5.800Q-4 -4.300 -2.900 -4.500Q-1.500 -2.500 -2.500 -1z" fill="#ffd45e"/>';
/** Сабля, воткнутая в землю. */
const sabre = (x: number, lean: number): string => `<g transform="translate(${x} 1.500) rotate(${lean})">${shape('M-.8 0V-9.500H.8V0z', '#d8dfe3', 0.6)}<path d="M-3 -9.500H3" stroke="#23170c" stroke-width="2.200" stroke-linecap="round"/><path d="M-3 -9.500H3" stroke="#d9a441" stroke-width="1.200" stroke-linecap="round"/>${shape('M-.9 -9.800V-13.500H.9V-9.800z', '#7d2018', 0.6)}</g>`;
/** Поле боя: костёр с дымом, воткнутые сабли и колесо разбитой пушки. */
export const FIELD = shade(14, 4.200, 0.5) + '<ellipse cx="-3" cy="0" rx="8" ry="2.600" fill="#2a1d12" opacity=".6"/>' + SMOKE + FIRE + `<g transform="translate(-11 -1) scale(1 .92)"><circle r="4" fill="none" stroke="${INK}" stroke-width="2.200"/><circle r="4" fill="none" stroke="#8a5a2e" stroke-width="1.200"/><path d="M-4 0H4M0 -4V4M-2.800 -2.800L2.800 2.800M2.800 -2.800L-2.800 2.800" stroke="#6b4423" stroke-width=".8"/></g>` + sabre(4.500, -13) + sabre(8, 14);

/** Горящие обломки на воде. */
export const WRECK = '<ellipse cy="1" rx="13" ry="3.600" fill="#0a2230" opacity=".45"/>' + SMOKE + FIRE + shape('M-11 .5L-1.500 -2.600L.5 .4L-9 3z', '#6d4a2a') + shape('M2 2.300L10.500 -1.500L12 .3L4 4z', '#80582f') + '<path d="M6 .8L9.500 -9" stroke="#23170c" stroke-width="2"/><path d="M6 .8L9.500 -9" stroke="#8a5a2e" stroke-width="1.100"/>' + shape('M9 -8.500L3.500 -5.500L7.300 -3.600z', '#e6dabd', 0.5) + '<path d="M-13 3.600q2 -1.300 4 0t4 0M3 5.200q2 -1.300 4 0t4 0" fill="none" stroke="#cfe6ee" stroke-width=".8" opacity=".8"/>';

/** Перехваченный груз: бочка и ящик на волнах. */
export const CARGO = '<ellipse cy="1" rx="12" ry="3.400" fill="#0a2230" opacity=".45"/>' + shape('M-9.500 1.500V-6.500H-1V1.500z', '#a9793f') + '<path d="M-9 -4H-1.500M-9 -1.500H-1.500M-9 -6L-1.500 1" stroke="#6b4423" stroke-width=".8"/>' + shape('M2 -5Q6 -6.600 10 -5Q11.300 -1.700 10 1.800Q6 3.200 2 1.800Q.8 -1.700 2 -5z', '#8a5a2e') + '<path d="M1.500 -3.400Q6 -4.700 10.500 -3.400M1.500 .2Q6 1.300 10.500 .2" fill="none" stroke="#3b3f44" stroke-width="1"/><path d="M-12 2.800q2 -1.300 4 0t4 0t4 0t4 0t4 0" fill="none" stroke="#cfe6ee" stroke-width=".9" opacity=".85"/>';

/** Флаг врага на древке, воткнутый в землю; своего рисунка у флага нет — ничего. */
export const flagpole = (href: string | null, x: number, y: number): string =>
  !href ? '' : `<g transform="translate(${x} ${y})"><path d="M0 0V-25" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"/><path d="M0 0V-25" stroke="#a5743f" stroke-width="1.300" stroke-linecap="round"/><circle cy="-25.500" r="1.400" fill="#d9a441" stroke="${INK}" stroke-width=".5"/><image href="${href}" x="1" y="-24.500" width="16.500" height="11" preserveAspectRatio="none"/><path d="M1 -24.500h16.500v11h-16.500z" fill="none" stroke="${INK}" stroke-width=".7"/></g>`;
