# `technology`

Свод: `docs/engine/Свод правил — наука.md` (У). Общий договор модуля — `packages/rules/README.md`; здесь только то, что касается этого модуля.

## Договор

- Имён наук вне `technology` и `content/technology.ts` нет.
- Что даёт наука, записано в её строке таблицы `content/technology.ts`.
- Другие модули спрашивают функциями из `api.ts`: `levelCap`, `recipeOpen`, `regimentOpen`, `gunsOf` и другие.
- Новая польза от науки — поле в строке таблицы и функция рядом с ними.
