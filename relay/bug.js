// Приёмник «Сообщить об ошибке»: игра шлёт сюда текст и запись партии, он заводит Issue в WalentinG/imp.
// Ключ GitHub живёт только здесь, в секрете GITHUB_TOKEN, — на страницу игры он не попадает.
const REPO = 'WalentinG/imp';
const ORIGINS = ['https://walenting.github.io', 'http://localhost:3000', 'http://localhost:5173', 'http://127.0.0.1:3000'];
const LIMIT = 65000; // описание Issue — до 65536 знаков

const reply = (origin, status, data) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' },
  });

const github = (env, path, body) =>
  fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'imp-bug-relay', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') ?? '';
    if (!ORIGINS.includes(origin)) return new Response('нет', { status: 403 });
    if (request.method === 'OPTIONS') return reply(origin, 204, null);
    if (request.method !== 'POST') return reply(origin, 405, { error: 'только POST' });
    const { title, text, place, save } = await request.json().catch(() => ({}));
    if (typeof text !== 'string' || !text.trim() || text.length > 5000) return reply(origin, 400, { error: 'нет описания' });
    if (typeof save !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(save) || save.length > 2 * LIMIT) return reply(origin, 400, { error: 'нет записи партии' });
    const record = `<details><summary>Запись партии</summary>\n\nimp-save:${save}\n\n</details>\n`;
    const head = `${text.trim()}\n\n---\n${String(place ?? '').slice(0, 300)}\n`;
    // Запись влезла — в описание; нет — первым комментарием (scripts/bug-save.mjs ищет и там).
    const inside = head.length + record.length <= LIMIT;
    const made = await github(env, 'issues', { title: String(title ?? 'Ошибка').slice(0, 200), body: inside ? head + record : head, labels: ['bug'] });
    if (!made.ok) return reply(origin, 502, { error: `GitHub ответил ${made.status}` });
    const { number } = await made.json();
    if (!inside && !(await github(env, `issues/${number}/comments`, { body: record })).ok) return reply(origin, 502, { error: 'запись партии не легла', number });
    return reply(origin, 200, { number });
  },
};
