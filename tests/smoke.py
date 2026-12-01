"""Headless smoke test: title -> intro -> first flight -> results -> hangar, on 3 aspect ratios.
Usage: python3 tests/smoke.py  (needs: pip install playwright && playwright install chromium)"""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
URL = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'index.html'))
VIEWS = {'phone_9x16': (405, 720), 'square_1x1': (700, 700), 'desktop_16x9': (1280, 720)}
async def run_view(p, name, w, h, chrome):
    kw = {'executable_path': chrome} if chrome else {}
    b = await p.chromium.launch(args=['--no-sandbox'], **kw)
    pg = await b.new_page(viewport={'width': w, 'height': h})
    await pg.route('**/*', lambda r: r.abort() if not r.request.url.startswith('file://') else r.continue_())
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(400)
    await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(500)
    await pg.click('#bPlay'); await pg.wait_for_timeout(500)
    for _ in range(6):
        if await pg.is_visible('#iNext'):
            await pg.click('#iNext'); await pg.wait_for_timeout(200)
    await pg.wait_for_timeout(600)
    if await pg.is_visible('#bLaunch'):
        await pg.click('#bLaunch'); await pg.wait_for_timeout(500)
    await pg.mouse.move(w * .5, h * .5); await pg.mouse.down()
    await pg.mouse.move(w * .5 - 60, h * .5 + 90, steps=6); await pg.mouse.up()
    ok = False
    for _ in range(300):
        await pg.wait_for_timeout(100)
        if await pg.is_visible('#oRes'):
            ok = True; break
    os.makedirs('test-shots', exist_ok=True)
    await pg.screenshot(path=f'test-shots/{name}.png')
    await b.close()
    return ok, errs
async def main():
    chrome = os.environ.get('CHROME_PATH')
    bad = False
    async with async_playwright() as p:
        for name, (w, h) in VIEWS.items():
            ok, errs = await run_view(p, name, w, h, chrome)
            print(f'{name}: flight_completed={ok} errors={errs or "none"}')
            bad |= (not ok) or bool(errs)
    sys.exit(1 if bad else 0)
asyncio.run(main())
