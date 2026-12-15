# Каталог графики

Создан `tools/build_catalog.py`. Править нужно опись `families.json`, а не этот файл.

Семейство это один лист с понятным устройством: **эволюция** (один объект по возрастам или уровням), **виды** (разные объекты одного рода), **сетка** (два признака), **старое** (ранние листы).

## Как заменить лист

1. Новый лист положить в `assets/source/…` под следующим номером.
2. Нарезать в тот же атлас той же командой (она записана в описи, поле `cut`).
3. `python3 tools/build_catalog.py`: проверит число спрайтов, обновит таблицу генератора, обзорные листы и картинки страниц.
4. `npm run scene` в `packages/world`, чтобы страницы увидели новую таблицу.

Порядок спрайтов в листе менять нельзя: номер это строка × число столбцов + столбец.

## Семейства

| Семейство | Группа | Устройство | Спрайтов | Где используется | Состояние | Исходник |
| --- | --- | --- | --- | --- | --- | --- |
| **Деревья: порода и возраст** (`trees-ages`) | природа | эволюция: 4×6, растёт по строкам | 24 | worldgen, forestlab | в работе: экологическая модель леса | `04-relief/astra-species-ages-01.png` |
| **Деревья: лиственные породы и возраст** (`trees-ages-broadleaf`) | природа | эволюция: 4×6, растёт по строкам | 24 | worldgen, forestlab | в работе: экологическая модель леса | `04-relief/astra-species-ages-02.png` |
| **Горы: тип и размер** (`mountains`) | природа | эволюция: 3×4, растёт по строкам | 12 | worldgen, forestlab | в работе (кроме мира держав) | `04-relief/gemini-mountains-01.png` |
| **Горы: тип и размер, второй вариант** (`mountains-b`) | природа | эволюция: 3×4, растёт по строкам | 12 | worldgen, forestlab | в работе (кроме мира держав) | `04-relief/gemini-mountains-02.png` |
| **Хозяйства по уровням** (`econ`) | хозяйство | эволюция: 5×5, растёт по столбцам | 25 | realm | в работе | `08-econ/astra-econ-01.png` |
| **Город провинции: укрепления** (`town-forts`) | поселения | эволюция: 1×4, растёт по столбцам | 4 | realm | в работе | `05-settlements/astra-town-forts-01.png` |
| **Северный город: укрепления** (`north-town-forts`) | поселения | эволюция: 1×4, растёт по столбцам | 4 | нигде | не подключено | `05-settlements/astra-settlements-final-01.png` |
| **Колония: рост** (`colonies`) | поселения | эволюция: 1×4, растёт по столбцам | 4 | нигде | не подключено (Новый Свет) | `05-settlements/astra-settlements-final-01.png` |
| **Сельские поселения по размеру** (`villages`) | поселения | эволюция: 3×3, растёт по строкам | 9 | realm | в работе | `05-settlements/astra-villages-01.png` |
| **Столицы великих держав** (`capitals`) | поселения | виды: 1×8 | 8 | realm | в работе | `05-settlements/astra-capitals-01.png`, `05-settlements/astra-capitals-02.png` |
| **Столицы малых стран** (`minor-capitals`) | поселения | виды: 1×6 | 6 | realm | в работе | `05-settlements/astra-minor-capitals-01.png` |
| **Города провинций** (`towns`) | поселения | виды: 1×9 | 9 | realm | в работе | `05-settlements/astra-towns-01.png` |
| **Пристройки к городу** (`town-annexes`) | поселения | виды: 1×4 | 4 | realm | в работе | `05-settlements/astra-settlements-final-01.png` |
| **Поселения племён** (`tribes`) | поселения | виды: 1×4 | 4 | нигде | не подключено (Новый Свет) | `05-settlements/astra-settlements-final-01.png` |
| **Порты: тип и сторона воды** (`ports`) | инфраструктура | сетка: 4×4 | 16 | realm | в работе; речная пристань не подключена | `06-ports/gemini-ports-01.png` |
| **Мосты: материал и направление** (`bridges`) | инфраструктура | сетка: 1×8 | 8 | realm | в работе | `07-roads/gemini-roads-01.png` |
| **Части дорог** (`road-parts`) | инфраструктура | виды: 1×8 | 8 | нигде | не подключено | `07-roads/gemini-roads-01.png` |
| **Пятна земли (плоские)** (`ground-patches`) | земля | виды: 1×8 | 8 | realm | в работе: первые четыре | `09-terrain/astra-oldworld-terrain-01.png` |
| **Дикая местность** (`wild`) | природа | виды: 1×8 | 8 | нигде | не подключено | `09-terrain/astra-oldworld-terrain-01.png` |
| **Гребни, отроги, предгорья, скальные выходы** (`foothills`) | природа | сетка: 4×4 | 16 | town, island | в работе (benchmark) | `04-relief/foothills-01.png` |
| **Низкий берег** (`low-coast`) | природа | сетка: 4×4 | 16 | town, island | в работе (benchmark) | `04-relief/lowcoast-01.png` |
| **Береговые скалы** (`coast-rocks`) | природа | сетка: 6×4 | 24 | worldgen, realm, forestlab | в работе | `04-relief/gemini-coastrocks-01.jpg`, `04-relief/astra-coastrocks-01.png` |
| **Горные массивы** (`massifs`) | природа | виды: 1×4 | 4 | worldgen, realm, forestlab | в работе; мало видов | `04-relief/gemini-massifs-01.jpg` |
| **Части хребта** (`ridge-parts`) | природа | сетка: 3×3 | 9 | worldgen, realm, forestlab | в работе | `04-relief/gemini-ridgeparts-01.jpg` |
| **Деревья, первый лист** (`trees-1`) | природа | сетка: 4×4 | 16 | worldgen, realm, forestlab | только прежняя модель леса и мир держав | `04-relief/astra-trees-01.png` |
| **Деревья, второй лист** (`trees-2`) | природа | сетка: 4×4 | 16 | worldgen, realm, forestlab | только прежняя модель леса и мир держав | `04-relief/astra-trees-02.png` |
| **Группы деревьев** (`tree-groups`) | природа | сетка: 3×3 | 9 | worldgen, realm, forestlab | только прежняя модель леса и мир держав | `04-relief/astra-treegroups-01.png` |
| **Подлесок** (`undergrowth`) | природа | сетка: 3×4 | 12 | worldgen, realm, forestlab | в работе | `04-relief/astra-undergrowth-01.png` |
| **Старые поселения и хозяйство** (`old-settlements`) | поселения | старое | 37 | worldgen | только в малых мирах; заменить новыми наборами | `03-objects/towns.png`, `03-objects/econ.png`, `03-objects/harbor.png` |
| **Корабли и отряды** (`ships-units`) | юниты | виды | 21 | worldgen, realm | корабли в работе, отряды не подключены | `03-objects/ships.png`, `03-objects/units.png` |
| **Речные объекты** (`river-objects`) | природа | виды | 8 | worldgen, realm, forestlab | в работе: валуны и камыш | `03-objects/riverobj.png` |
| **Старая природа** (`old-nature`) | природа | старое | 72 | нигде | не используется генератором; кандидат на удаление из таблицы | `03-objects/forest.png`, `03-objects/mount.png`, `03-objects/gmount.png`, `03-objects/rocks.png`, `03-objects/cliffs.png`, `03-objects/calib.png`, `03-objects/patches.png` |
| **Малые листы деревьев TREE.01–10** (`small-tree-sheets`) | природа | старое | — | refworld | только в эталонной сцене; в пакет мира не входят | `04-relief/astra-oaks-01.png и ещё девять` |

## Что не так

Замечаний нет.
