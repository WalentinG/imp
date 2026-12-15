# imp

Пошаговая стратегия по мотивам Imperialism II.

Генерация мира по сетке и его отрисовка — пакет `packages/atlas` (`@imp/atlas`). Построение сетки из картинки (страница разметки, перевод в Grid v1, проверка, черновое распознавание) — `packages/gridtools`, экспериментальный пакет. Формат сетки карты — `docs/grid-v1.md` (примеры: `docs/examples/basic.json`, `docs/examples/portugal.json`). Обмен данными о карте между движком правил и миром/UI — `docs/board-contract.md`. Как запускать и как он устроен — в `packages/atlas/README.md` и `packages/atlas/HANDOFF.md`.

Движок правил — `packages/rules` (`@imp/rules`): готово ядро, модулей правил ещё нет. Как устроен — `packages/rules/README.md`, что дальше — `docs/engine/HANDOFF.md`. Остальные документы проекта и архив — `docs/README.md`.

```
cd packages/atlas
npm install
npm test
```
