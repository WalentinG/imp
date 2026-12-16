// Открытый API @imp/sketch.
export { generateWorld, setBoard, setBuilding, setCity, setFort, setPort, setRoad, type World } from './world.ts';
export { applyChange, applyChanges } from './changes.ts';
export { cellAt, renderWorld, type RenderOptions } from './draw.ts';
export { renderLegend, renderPage } from './page.ts';
export { renderMini } from './drawRealms.ts';
export { shipFigure, soldier, unitFigure } from './figures.ts';
export { ownerColors } from './colors.ts';
export type { NameOf } from './scene.ts';
