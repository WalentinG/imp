#!/usr/bin/env python3
"""Кадры макета тем же способом, что packages/app/scripts/look.py: собранная игра, «Страны» → «Власть», поверх — mockup.css и mockup.js.
Сперва `npm run build -w @imp/atlas` и `npm run build -w @imp/app`. python3 docs/mockups/might/shoot.py [куда, иначе рядом]"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else HERE
DIST = os.path.join(HERE, '..', '..', '..', 'packages', 'app', 'dist')


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=DIST))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch()
    for name, width, height in (('pc', 1440, 900), ('phone', 390, 844)):
        page = browser.new_page(viewport={'width': width, 'height': height})
        page.on('pageerror', lambda e: print('ошибка страницы:', e))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        press = lambda css: page.evaluate('s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).pop()?.click()', css)
        page.wait_for_selector('.begin', timeout=60000)
        page.wait_for_timeout(1500)
        press('.begin')
        page.wait_for_timeout(2500)
        press('.dock nav button:nth-child(4)')
        page.wait_for_timeout(1000)
        press('.sh-sign[aria-label="Власть"]')
        page.wait_for_timeout(800)
        page.add_style_tag(path=os.path.join(HERE, 'mockup.css'))
        page.add_script_tag(path=os.path.join(HERE, 'mockup.js'))
        page.wait_for_timeout(600)
        page.screenshot(path=f'{OUT}/{name}.png')
    browser.close()
