# relay — приёмник «Сообщить об ошибке»

Игра на GitHub Pages не может хранить ключ GitHub: его увидел бы любой. Поэтому она шлёт текст ошибки и запись партии сюда, в Cloudflare Worker (`bug.js`), а он заводит Issue с меткой `bug`. Игрок GitHub не видит.

## Поставить (один раз, ~5 минут)

1. **Ключ GitHub.** github.com → Settings → Developer settings → Fine-grained tokens → Generate. Repository access: только `WalentinG/imp`. Permissions → Issues: Read and write. Больше ничего.
2. **Worker.** dash.cloudflare.com (бесплатный аккаунт) → Workers & Pages → Create → Worker «imp-bug» → Edit code → вставить `bug.js` целиком → Deploy.
3. **Секрет.** Worker → Settings → Variables and Secrets → Add: тип Secret, имя `GITHUB_TOKEN`, значение — ключ из шага 1.
4. **Адрес.** Адрес Worker (`https://imp-bug.<имя>.workers.dev`) вписать в `RELAY` в `packages/app/src/bugReport.ts`.

Или из терминала: `cd relay && npx wrangler deploy && npx wrangler secret put GITHUB_TOKEN`.

Пускает только запросы со страницы игры (`ORIGINS` в `bug.js`). Запись партии потом достаёт `node scripts/bug-save.mjs <номер Issue>`.
