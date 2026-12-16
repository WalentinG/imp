// Страница со схемой: рисунок, переключатели слоёв, масштаб и легенда. Один файл, открывается без сервера.
import { renderWorld, type RenderOptions } from './draw.ts';
import { esc, makeScene } from './scene.ts';
import { DEPOSITS, TERRAIN, UNITS } from './terrain.ts';
import type { World } from './world.ts';

const LAYERS: readonly (readonly [id: string, name: string])[] = [
  ['glyphs', 'ресурсы'], ['tint', 'заливка стран'], ['bands', 'кайма стран'], ['borders', 'области'], ['rivers', 'реки'], ['grid', 'сетка'],
  ['levels', 'постройки'], ['deposits', 'месторождения'], ['roads', 'дороги'], ['rails', 'рельсы'], ['towns', 'города'], ['labels', 'подписи'],
  ['ports', 'порты'], ['forts', 'форты'], ['units', 'отряды'], ['works', 'стройки'], ['armies', 'полки'], ['fleets', 'флоты'], ['lots', 'купленное'],
];

const item = (mark: string, text: string): string => `<span class="it">${mark}<span>${esc(text)}</span></span>`;
const swatch = (fill: string, inner = ''): string => `<svg width="22" height="22" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}" stroke="#999"/>${inner}</svg>`;
const round = (fill: string, sign: string): string => `<svg width="22" height="22" viewBox="0 0 20 20" font-family="sans-serif"><circle cx="10" cy="10" r="8" fill="${fill}"/><text x="10" y="13.5" font-size="9" font-weight="700" text-anchor="middle" fill="#fff">${sign}</text></svg>`;

/** Легенда: виды клеток, которые есть на этой карте, страны, знаки. */
export function renderLegend(world: World): string {
  const scene = makeScene(world, 40);
  const codes = Object.keys(TERRAIN).filter((code) => world.land.codes.includes(code));
  const group = (title: string, items: readonly string[]): string => (items.length ? `<div class="grp"><b>${title}</b>${items.join('')}</div>` : '');
  return (
    group('Земля', codes.map((code) => item(swatch(TERRAIN[code]!.fill, TERRAIN[code]!.glyph), TERRAIN[code]!.name + (TERRAIN[code]!.resource ? ` — ${TERRAIN[code]!.resource}` : '')))) +
    group('Страны', scene.owners.map((owner) => item(swatch(scene.color(owner)), owner + (world.board.colonies[owner] ? ` (колония ${world.board.colonies[owner]})` : '')))) +
    group('Месторождения', Object.values(DEPOSITS).map(([color, sign, name]) => item(round(color, sign), name))) +
    group('Отряды', Object.values(UNITS).map(([sign, name]) => item(round('#666', sign), name))) +
    group('Знаки', [
      item(swatch('#fff', '<rect x="4" y="4" width="12" height="12" fill="none" stroke="#111" stroke-width="2"/>'), 'столица'),
      item(swatch('#fff', '<circle cx="10" cy="10" r="5" fill="none" stroke="#111" stroke-width="2"/>'), 'город; второе кольцо — улучшен'),
      item(swatch('#fff', '<rect x="3" y="13" width="4" height="4" fill="#5b3a1a"/><rect x="8" y="13" width="4" height="4" fill="#5b3a1a"/>'), 'точки внизу клетки — уровень постройки'),
      item(swatch('#fff', '<path d="M4 3h12v7q0 5-6 7q-6-2-6-7z" fill="#444"/>'), 'форт, цифра — уровень'),
      item(swatch('#ff8a00'), 'стройка, цифра — сколько ходов осталось'),
      item(swatch('#fff', '<path d="M7 3v14" stroke="#111"/><rect x="7" y="3" width="9" height="7" fill="#666" stroke="#111"/>'), 'полки, цифра — сколько'),
      item(swatch('#9cc3dd', '<path d="M2 11h16l-3 5h-10z" fill="#666" stroke="#111"/><path d="M10 11V2l6 9z" fill="#fff" stroke="#111"/>'), 'корабли, цифра — сколько'),
      item(swatch('#fff', '<path d="M0 0h13L0 13z" fill="#666"/>'), 'клетка куплена державой'),
      item(swatch('#2b2f36'), 'не открыто'),
    ])
  );
}

const STYLE = 'body{margin:0;font:13px sans-serif;color:#222;background:#f4f4f1}header{padding:8px 12px;background:#fff;border-bottom:1px solid #ccc;position:sticky;top:0;z-index:1}h1{font-size:15px;margin:0 0 6px}label{margin-right:10px;white-space:nowrap}#map{overflow:auto;padding:12px}#map svg{display:block;height:auto}.legend{padding:0 12px 16px}.grp{margin:8px 0}.grp b{display:block;margin-bottom:4px}.it{display:inline-flex;align-items:center;gap:5px;margin:0 14px 4px 0}';
const SCRIPT = 'const svg=document.querySelector("#map svg"),base=+svg.getAttribute("width");document.querySelectorAll("[data-layer]").forEach(b=>b.onchange=()=>{const g=svg.querySelector("#sk-"+b.dataset.layer);if(g)g.style.display=b.checked?"":"none"});const z=document.querySelector("#zoom");z.oninput=()=>{svg.setAttribute("width",base*z.value/100);svg.removeAttribute("height")};';

/** Вся схема одной страницей HTML. */
export function renderPage(world: World, title: string, options: RenderOptions = {}): string {
  const boxes = LAYERS.map(([id, name]) => `<label><input type="checkbox" checked data-layer="${id}"> ${name}</label>`).join('');
  return (
    `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body>` +
    `<header><h1>${esc(title)}</h1><label>Масштаб <input id="zoom" type="range" min="25" max="200" value="100"></label>${boxes}</header>` +
    `<div id="map">${renderWorld(world, options)}</div><div class="legend">${renderLegend(world)}</div><script>${SCRIPT}</script></body></html>`
  );
}
