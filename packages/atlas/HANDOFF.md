# Atlas · состояние

16.12.2026. Пакет перестроен под короткий контекст, картинка и генерация прежние. История — DONE.md, читать по разделу. Постройки — BUILDINGS.md.

## Дальше

Домики готовы для всех типов и руд (BUILDINGS.md). Скот: 7–9 голов на клетку, размер — HERD в assets/scene.js.

Экран игры: части 1 «Карта без редактора» и 2 «Знаки» готовы, карта стоит в packages/app; замер на iPhone: загрузка 3,1 с, 58 кадров/с, худший кадр 29 мс.

## Тема → файлы → проверка

| Тема | Файлы | Проверка |
|---|---|---|
| вода | src/water.js, assets/rivers.js, assets/ground.js | proof 1055 |
| берег | assets/coast.js, src/surface.js; пена — ground.js | proof Portugal |
| горы | assets/ranges.js, src/mountains.js, relief.js, placement.js | ranges |
| дороги | assets/road-plan.js (прямые, мосты, подъезд к причалу), road-corridor.js (ширина, расчистка), roads.js (рисунок), rails.js, editor.js, scene.js, src/game.js | test, road-proof.cjs |
| порт | assets/road-plan.js (pierSpot), assets/roads.js, assets/sprites.json, assets/sprites/port-*.png, show.cjs | show -- port |
| города | assets/towns.js, assets/cities, samples/cities/sheet.png | cities.cjs, proof Portugal |
| цвет природы | assets/tone.js (тон крупных пятен, фактура цела), ground.js (`turfTone` — луг), wheat.js (пашня) | proof Portugal |
| границы | src/regions.js (линия), render.js boundaryLayer (области), signs.js drawBorders (чужие страны), realm.js (своя) | map.cjs |
| домики в клетке: раскладка, земля под ним, природа вокруг | src/slots.js, assets/footing.js, assets/clearing.js | test, снимок |
| лес, скот | assets/trees.js, livestock.js, src/placement.js | proof 1056 |
| карта без редактора | assets/map.js, pointer.js, map.html; снимок — src/game.js | map.cjs |
| движение карты, запас картинки | assets/glide.js, pointer.js; кэш пашен — wheat.js | map.cjs (glide.cjs) |
| приказы черновика: отряды поменьше, пунктир, леса, силуэт | assets/road-plan.js (planRoads), src/signs.js, scene.js | map.cjs (plans.cjs) |
| выбор и курсор: белая кайма, контур областей | assets/figures.js (portrait, townGlow), outline.js, pointer.js | map.cjs (figures.cjs, hover.cjs) |
| знаки партии: предметы вместо значков | src/signs.js, assets/signs.js, assets/things.js; картинки для них — PROMPTS.md, «Предметы на карте»; полный снимок — party.mjs, `all` | map.cjs, signs-proof |
| корабли, полки и отряды картинками | src/berths.js, assets/figures.js; картинки ship-*, army-*, unit-* | map.cjs (figures.cjs) |
| своя страна, имена, рельсы | assets/realm.js, src/names.js, assets/names.js, assets/rails.js | map.cjs (realm.cjs) |
| Новый Свет | samples/new-world/README.md, assets/new-land.js и wheat.js. Анды — прибой, ущелье, лес и террасы Куско. Дальше — разнообразить вершины и соединить ложбины хребта | test, proof Nw-South city-4 |
| постройка | BUILDINGS.md, строка в assets/sprites.json | show |

## Не решено
- Порт: проверить стоянку настоящего флота (в show -- port фрегат размещён вручную).

- Горы: повторы снежных вершин и боковых склонов, седловины не как в эталоне, глубина долин на ridge99.
- Берег: свет на боковых гранях скал, переход в траву, ровные кромки бухт; пары камней в воде западнее мыса, линия пены.
- Предметы партии, кроме руды (иконки товаров из app), нарисованы кодом, ждут картинок; издали отряды и флоты — простые знаки. Не рисуются закрытые клетки.
- Города слоями: флаг страны нарисован в картинке столицы и при захвате не меняется. Город племени в партии — селение своего народа: `app` отдаёт `art.tribes` (область → племя), темы земли (`themes`) в партии нет; с фортом город европейский.
- Дороги: каждое ребро — прямая между серединами клеток шириной 3,2 единицы, без обходов, ворот и скруглений; дома, город и рельеф её не двигают. Проверка — road-proof.cjs.
- Корабль у причала стоит на клетке моря: касание корабля открывает море, флот дома открывает клетка столицы с кружком числа.
- Города и амбары: посадка у рек, одинаковые фасады.
- Лес: кромка на 1056. Овцы касаются скал. Цвет и тени.
- Клик в горах: верх клетки отдаётся соседней сверху (cellAt без рельефа).
- На телефонах проверен один iPhone (Safari), Android — нет. Холсты карты 46 × 33 — около 110 МБ, из них 26 плиток воды по 2,4 МБ.
- Глазами: ограды, ширина русла, скот у Lisbon и Alex.
- Земля Нового Света нарисована кодом, своих картинок нет. party.mjs ещё на party-world.json: на нём стоят координаты тестов.
- Ширину пашни g задаёт GRAIN_WIDTH в src/game.js (0,44–0,76 клетки); общий масштаб предметов карты — BUILDINGS.md, «Замысел». assets/sprite-draw.js кэширует мощение и резкость, assets/render.js смягчает затемнение фасадов.
- Имена стран: map.cjs рисует их шрифтом fonts/LiberationSerif-Bold.ttf, а место считает по ширине Georgia Bold (на 20% шире). 8 точек — крайний размер: им при виде всей карты подписана Португалия. В мирах 1–3 игры (86 × 33) на масштабе 0,1 имён Португалии и ещё 1–5 стран нет, на 0,16 есть все.

- Пашня g: в groups соседние амбары уровня 2 повторяют силуэт. Попробовать зеркалить по клетке с сохранением света слева сверху.

- Предметы на карте: леса, дорога и рельсы, порт и разведка переведены на спрайты. Леса ажурные, у брёвен увеличены лента и инструменты. Столб, флаг и вымпел используют спрайты с окраской ткани по владельцу, число рисуется отдельно.

- Предметы app: причал, шурф, поле боя, обломки и груз подключены в mapThings.ts, дым отдельным слоем. Все 16 курсоров встроены в app через cursorArt.ts и mapSigns.ts.
