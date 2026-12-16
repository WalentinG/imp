# @imp/sketch — схема мира

Тот же вход, что у `@imp/atlas`: сетка Grid v1 (`docs/grid-v1.md`) и снимок `board` движка (`docs/board-contract.md`, версия 6). Вместо графики — схема: клетка своим цветом, значок ресурса, страны, области, города и всё, что стоит на карте. На ней видно всё, что есть в контракте, поэтому на ней можно играть и проверять генератор карт, пока графика не готова.

Пакет ни от чего не зависит в работе: из `@imp/rules` берутся только типы. `atlas`, `rules` и `worlds` о нём не знают.

```
npm test -w @imp/sketch                                  # входит в npm test корня
npm run -s show -w @imp/sketch -- 17                     # мир №17 на начало партии → dist/world-17.html
npm run -s show -w @imp/sketch -- docs/examples/portugal.json
```

## API

```ts
const world = generateWorld(grid);            // земля считается один раз
setBoard(world, viewFor(game, 'portugal'));   // снимок целиком…
applyChanges(world, boardChanges(до, после)); // …или изменения за ход; результат один и тот же
const svg = renderWorld(world, { cell: 40 }); // строка SVG
```

- `setBuilding`, `setCity`, `setRoad`, `setPort`, `setFort` — как у atlas; у `setRoad` седьмой аргумент `true` — рельсы, у `setFort` пятый — уровень.
- `applyChange` знает все операции раздела 5 контракта, неизвестную пропускает.
- `renderWorld` — чистая функция. Слои — группы `<g id="sk-имя">`: `land glyphs tint rivers coast borders bands hidden grid roads rails lots levels deposits towns ports forts works units armies fleets labels`, названия стран — `names`. Настройки: `cell`, `grid`, `borders`, `tint`; `me` — чьими глазами карта (своя земля яркая, с толстой каймой, чужая приглушена); `names(вид, имя)` — имена стран и городов для экрана.
- `renderMini(world, me)` — мини-карта: клетка 1×1 цвета хозяина. `unitFigure`, `soldier`, `shipFigure` — те же фигурки, что на карте, для карточек экрана.
- Клетка земли — `<rect data-cell="x,y">` с подсказкой `<title>`: вид, ресурс, уровень, месторождение, область, владелец. Указатель ловят только они. `cellAt(world, px, py, cell)` — клетка под точкой.
- `renderPage(world, заголовок)` — страница одним файлом: схема, переключатели слоёв, масштаб, легенда (`renderLegend`).

## Отличия от контракта генератора

- Выход — строка SVG, а не рисунок на canvas с камерой: масштаб и сдвиг делает страница.
- У `World` нет полей рельефа (`height`, `moisture`, `forest`, `objects`): схеме они не нужны. Есть `grid`, `land` (только читать) и `board`.
- Закрытые клетки (`hidden`) залиты тёмным, о них ничего не сказано и в подсказке.

## Что где

| Файл | Что делает |
| --- | --- |
| `src/world.ts`, `changes.ts` | мир, вызовы слоёв, операции `changes` |
| `src/land.ts`, `layout.ts` | земля: клетки, квадраты, берег, границы областей, реки |
| `src/terrain.ts`, `colors.ts` | таблицы: виды клеток и их значки, месторождения, отряды, цвета стран |
| `src/draw.ts` | собирает рисунок из слоёв |
| `src/drawLand.ts`, `drawRealms.ts`, `drawGame.ts` | слои земли, стран, игры |
| `src/figures.ts` | фигурки отрядов, полка, корабля, города, столицы, построек |
| `src/scene.ts` | общее для слоёв: владельцы, цвета, помощники SVG |
| `src/page.ts` | страница и легенда |
| `test/fixture.ts` | карта 6×5, где есть каждый слой снимка |
