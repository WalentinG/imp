// Собирает страницу разметки в один файл dist/markup.html (скрипты внутри, картинка по умолчанию — если задана)
// node build.cjs [картинка-по-умолчанию.jpg]
const fs = require('fs'), path = require('path');
let s = fs.readFileSync('page/markup.html', 'utf8');
for (const f of ['convert', 'check']) s = s.replace(`<script src="../src/${f}.js"></script>`, `<script>${fs.readFileSync(`src/${f}.js`, 'utf8')}</script>`);
const img = process.argv[2];
if (img) s = s.replace('syncInputs();out();draw();\n}', `loadImg('data:image/${path.extname(img).slice(1).replace('jpg','jpeg')};base64,${fs.readFileSync(img).toString('base64')}');\nsyncInputs();out();draw();\n}`);
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/markup.html', s);
console.log('dist/markup.html', (s.length / 1024 | 0) + ' КБ');
