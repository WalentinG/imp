# @imp/app — экран игры

Партия человека против ботов в браузере. План и прогресс — `docs/Экран — первая играбельная версия.md` в корне. О пакете не знает никто; он знает `rules`, `bots`, `worlds`, `atlas`, у `atlas` берёт только собранный `dist/map.js` и отдаёт ему одни данные.

**Это оглавление.** Найди свой экран в таблице и прочитай один его файл из `docs/`. Новое поведение экрана пиши туда же, не сюда; сюда — только строку о новом файле `docs/`.

| Экран или тема | Документ | Главные файлы `src` |
| --- | --- | --- |
| Партия, черновик приказов, запись, словарь, белый список событий | [party](docs/party.md) | `party.ts`, `draft.ts`, `storage.ts`, `words.ts`, `events.ts`, `gameScreen.ts` |
| Карта, отметки, курсор, правая панель, мини-карта | [map](docs/map.md) | `mapView.ts`, `mapData.ts`, `mapMarks.ts`, `atlas.ts`, `sidePanel.ts` |
| Приказы касанием, панель отряда, очередь ждущих | [orders](docs/orders.md) | `tapActions.ts`, `tapMenu.ts`, `unitOrders.ts`, `unitPanel.ts`, `draftMarks.ts` |
| Карточка клетки и своего города | [cell](docs/cell.md) | `cellCard.ts`, `cellInfo.ts`, `cellFacts.ts`, `townHead.ts` |
| Материалы работ, нехватка, клетки без дороги | [materials](docs/materials.md) | `shortage.ts`, `unitCosts.ts`, `workShort.ts`, `supply.ts` |
| Полки и корабли: плитки, приказы, сон, смелость | [forces](docs/forces.md) | `forceOrders.ts`, `forceCard.ts`, `troopPanel.ts`, `forceSleep.ts` |
| «Книга»: армия, флот, отряды, земли, державы | [book](docs/book.md) | `bookScreen.ts`, `bookRows.ts`, `lands.ts`, `powers.ts` |
| «Хозяйство»: завод, склад, труд | [economy](docs/economy.md) | `economyScreen.ts`, `plantPage.ts`, `economyOrders.ts`, `economyLimits.ts` |
| Найм: казарма, верфь, рабочие, отряды | [hire](docs/hire.md) | `hirePage.ts`, `hireRoster.ts`, `hireDuels.ts`, `economyKinds.ts` |
| Еда | [food](docs/food.md) | `foodBudget.ts`, `foodWindow.ts` |
| «Перевозка», трюмы | [haul](docs/haul.md) | `haulScreen.ts`, `haul.ts`, `holdSplit.ts`, `freight.ts` |
| «Рынок», быстрая продажа | [market](docs/market.md) | `marketScreen.ts`, `tradeOrders.ts`, `quickSale.ts` |
| «Наука», цель и «Авто» | [science](docs/science.md) | `scienceScreen.ts`, `scienceSum.ts`, `autoStudy.ts`, `researchOrders.ts` |
| «Страны», договоры, предложения держав | [countries](docs/countries.md) | `countriesScreen.ts`, `countryOrders.ts`, `offers.ts` |
| «Власть», карта старинным атласом | [power](docs/power.md) | `standing.ts`, `powerPage.ts`, `atlasView.ts` |
| «Сила»: показатели и место каждой державы | [might](docs/might.md) | `might.ts`, `mightTotal.ts`, `mightPage.ts`, `mightHistory.ts`, `mightChart.ts` |
| Новый Свет: неизвестное, земля на продажу, племена | [new-world](docs/new-world.md) | `unknown.ts`, `lots.ts`, `tribes.ts` |
| Письмо «Перед концом хода» | [turn-end](docs/turn-end.md) | `turnSheet.ts`, `idleSpots.ts` |
| После хода: газета, предложения, итог, конец партии | [report](docs/report.md) | `turnStart.ts`, `gazette.ts`, `offerScreen.ts`, `reportScreen.ts`, `turnReport.ts` |
| Бой: лист «Бои» и знаки на карте | [battle](docs/battle.md) | `fights.ts`, `fightPage.ts`, `battleView.ts`, `battleMarks.ts` |
| «Начало», меню партии, сообщение об ошибке | [start](docs/start.md) | `startScreen.ts`, `gameMenu.ts`, `bugReport.ts` |
| Звук | [sound](docs/sound.md) | `sounds.ts`, `soundPlayer.ts` |
| Стиль экранов, кнопки, осмотр | [style](docs/style.md) | `scripts/look.py`, `scripts/sign-art.py` |
| Каркас экрана, стили, картинки, иконки | [shell](docs/shell.md) | `shell.ts`, `shellParts.ts`, `menuRibbon.ts`, `icons.ts` |

Файла нет в таблице — `rg -l имяФайла packages/app/docs`.

## Команды

```
cd packages/app
npm run test:screen -- market # в работе: типы и тесты одного экрана
npm test                      # типы и все тесты пакета

# сборка — из корня
npm run build -w @imp/atlas # сперва она: dist/map.js, карта, 11 МБ
npm run build -w @imp/app   # dist/: index.html, *.css, app.js, icons.webp, art/, fonts/, sounds/, map.js; на Pages — /play/
```

Тема для `test:screen` — начало имени файла в `test/`, можно несколько: `-- market quickSale offers`; незнакомая — ошибка со списком. Имена тестов — в документе экрана. Мир в тестах бери из `test/world.ts`, а не `findWorld` из `src/party.ts`.
