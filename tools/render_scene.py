# Снимок страницы сцены в файл: открывает страницу в браузере без экрана, ждёт конца отрисовки, сохраняет холст.
# Перед запуском: npm run scenes и в корне репозитория python3 -m http.server 8000.
# Запуск: python3 tools/render_scene.py town benchmark/03-что-изменено.jpg ["?classic=1"] [--three путь/к/three.min.js]
# Нужны: pip install playwright, playwright install chromium. Без --three библиотека three.js берётся из сети.
import asyncio, base64, sys
from playwright.async_api import async_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
scene, out, query = args[0], args[1], (args[2] if len(args) > 2 else '')
three = sys.argv[sys.argv.index('--three') + 1] if '--three' in sys.argv else None

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        page = await browser.new_page(viewport={'width': 1200, 'height': 900})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        if three:
            body = open(three, 'rb').read()
            await page.route('**/three.min.js', lambda r: r.fulfill(body=body, content_type='application/javascript'))
        await page.goto(f'http://localhost:8000/scenes/{scene}/{query}', wait_until='load')
        text = ''
        for _ in range(360):  # до трёх минут: без видеокарты большая сцена рисуется долго
            text = await page.evaluate('document.body.innerText')
            if 'нарисован' in text or errors:
                break
            await page.wait_for_timeout(500)
        data = await page.evaluate("document.querySelector('canvas').toDataURL('image/jpeg', 0.9)")
        open(out, 'wb').write(base64.b64decode(data.split(',')[1]))
        print(out, '|', next((l for l in text.split('\n') if 'нарисован' in l), 'отрисовка не закончилась'), '|', errors[:3] or 'ошибок нет')
        await browser.close()

asyncio.run(main())
