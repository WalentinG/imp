#!/usr/bin/env python3
"""Осмотр глазами (docs/style.md): снимает экраны собранной игры на ПК и телефоне. python3 scripts/look.py [куда, иначе /tmp/look]"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/look'
DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
TURNS = 40  # за столько ходов газета выходит


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


def tour(page, shot):
    seen = lambda css: page.evaluate('s => [...document.querySelectorAll(s)].some(e => e.getClientRects().length)', css)
    press = lambda css: page.evaluate('s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).pop()?.click()', css)
    page.wait_for_selector('.begin', timeout=60000)
    page.wait_for_timeout(1500)
    page.locator('.begin').scroll_into_view_if_needed()
    shot('start')
    press('.begin')
    page.wait_for_timeout(2500)
    shot('map')
    # Казарма и летопись её рода.
    press('.dock nav button:nth-child(2)')
    press('.economy .sh-sign[aria-label^="Казарма"]')
    page.wait_for_timeout(700)
    shot('barracks')
    press('.hr-lore')
    page.wait_for_timeout(700)
    shot('lore')
    page.keyboard.press('Escape')
    press('.economy .sh-back')
    # Что вышло поверх карты — снять один раз и закрыть своей кнопкой.
    over = {'end': ('.endturn', '.et-go'), 'gazette': ('.gazette', '.gz-go'), 'threat': ('.threat', '.lt-acts button'), 'offer': ('.offer', '.of-seal.no'), 'report': ('.report', '.sh-next button')}
    done = set()
    for _ in range(TURNS):
        press('.dock .turn')
        page.wait_for_timeout(300)
        page.wait_for_selector('.dock .turn.flip', state='detached')
        while name := next((n for n, (css, _) in over.items() if seen(css)), None):
            if name not in done:
                page.wait_for_timeout(1500)
                shot(name)
                done.add(name)
            press(over[name][1])
            page.wait_for_timeout(200)
            page.wait_for_selector('.dock .turn.flip', state='detached')
        if 'gazette' in done: break
    print('сняты:', *sorted(done))


os.makedirs(OUT, exist_ok=True)
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=DIST))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch()
    for name, width, height in (('pc', 1440, 900), ('phone', 390, 844)):
        page = browser.new_page(viewport={'width': width, 'height': height})
        page.on('pageerror', lambda e: print('ошибка страницы:', e))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        tour(page, lambda what: page.screenshot(path=f'{OUT}/{what}-{name}.png'))
    browser.close()
