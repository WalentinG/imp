# @imp/atlas

Генератор мира по сетке Grid v1 и его отрисовка. Состояние и темы — HANDOFF.md, постройки — BUILDINGS.md, история — DONE.md.

## Конвейер

Grid v1 → traceWater → mountainPlan → buildRelief → surfaceMesh → placeNature → buildBoundaries → игровые слои → проекция.

- `src/` — генерация, чистые функции. world.js ведёт конвейер, grid.js проверяет сетку, scenarios.js даёт сцены и случайные карты.
- `assets/*.js` — отрисовка в браузере: render.js собирает кадр, темы лежат в своих файлах (таблица в HANDOFF.md). Модули получают зависимости аргументом.
- `assets/sprites.json` — таблица спрайтов, `assets/sprites/` — картинки.
- `dist/` — собранное, в git не лежит: world.js (из src), sprite-data.js (таблица с картинками). `Atlas-79.html` — вся карта одним файлом, открывается без сервера, нужен WebGL 2.
- Состав и порядок модулей задаёт index.html; стенд и тесты читают его оттуда.

## API (dist/world.js)

`generateWorld(grid)` создаёт мир; одинаковый grid и seed дают одинаковый мир. Смену типа земли делает `updateCell` полной генерацией. Вызовы ниже меняют мир на месте, землю не пересчитывают; в редакторе после них `invalidate()`.

- `setBuilding(world,x,y,level)` — уровень 0–4, ноль убирает постройку.
- `setCity(world,x,y,{name,type})` или `null`.
- `setRoad(world,x,y,u,v,on)` — участок между соседними клетками.
- `setPort(world,x,y,on)`, `setFort(world,x,y,on)` — схематичные знаки.

Сохраняйте `world.grid`. `world.land` только читать.

## Команды

Из каталога пакета. С `-s` npm не печатает свою шапку.

| Команда | Что делает |
|---|---|
| `npm run -s build` | dist/ и Atlas-79.html; проверяет таблицу спрайтов |
| `npm test` | сборка, 15 карт, слои, свет, хребты, макет DOM |
| `npm run -s show -- g` | остров 4×4 типа g: уровни 1–4, ряд с дорогой, эталон; печатает путь к PNG |
| `npm run -s proof` | Португалия: world-level1.png, world-level4.png, dist/proof.json |
| `node proof.cjs 1055` | world-1055.png; так же 1056, 1057 |
| `node proof.cjs Portugal reference` | кадр как в reference.png; смотреть — reference-small.jpg, полный нужен только site/compare.html |
| `npm run -s ranges` | world-ridge1.png, ridge2, ridge99 |

При успехе команды почти молчат, при ошибке печатают причину и файл:строку. Снимкам нужны @napi-rs/canvas, Python, Pillow, EGL и GLES 3 (surfaceless). Кадр 1319×1193. Снимки не запускать параллельно: у них общие временные файлы. Сравнение «до / после»: снять кадр до правки, после — сравнить файлы.

## Редактор

В режиме «Двигать» клик меняет уровень клетки по кругу 1 → 4 → пусто. У кустарника и выгона предел 1. Меню «Сцены и JSON» переключает карты и виды рельефа и света.
