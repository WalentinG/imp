# imp

Пошаговая стратегия по мотивам Imperialism II.

Генерация мира по сетке и его отрисовка — пакет `packages/atlas` (`@imp/atlas`). Построение сетки из картинки (страница разметки, перевод в Grid v1, проверка, черновое распознавание) — `packages/gridtools`, экспериментальный пакет. Формат сетки карты — `docs/grid-v1.md` (примеры: `docs/examples/basic.json`, `docs/examples/portugal.json`). Обмен данными о карте между движком правил и миром/UI — `docs/board-contract.md`. Как запускать и как он устроен — в `packages/atlas/README.md` и `packages/atlas/HANDOFF.md`.

Движок правил — `packages/rules` (`@imp/rules`), чистые функции без экрана. Документы движка:

- `docs/engine/HANDOFF.md` — вход в сессию: состояние, что читать, что дальше. Вопросы к автору — `docs/engine/QUESTIONS.md`.
- `packages/rules/README.md` — слои, общий договор модуля, таблица модулей.
- `packages/rules/src/modules/<имя>/README.md` — договор одного модуля.
- `docs/engine/Свод правил — <тема>.md` — пронумерованные правила; рядом «<имя свода> — заметки.md»: как сделано и замеры.
- `docs/engine/DONE.md` — что сделано и чем принято; `packages/rules/test/README.md` — карты, боты и партии в тестах.

Остальные документы проекта и архив — `docs/README.md`.

```
cd packages/atlas
npm install
npm test
```
