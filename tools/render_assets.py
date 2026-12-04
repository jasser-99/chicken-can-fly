"""Render the store icon and thumbnails into assets/ using tools/render_assets.html (the game's own ART code).
Usage: python3 tools/render_assets.py   (needs: pip install playwright && python3 -m playwright install chromium;
set CHROME_PATH to use an existing Chromium)."""
import asyncio, base64, os, sys
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PAGE = 'file://' + os.path.join(ROOT, 'tools', 'render_assets.html')
OUT = os.path.join(ROOT, 'assets')
async def main():
    chrome = os.environ.get('CHROME_PATH')
    kw = {'executable_path': chrome} if chrome else {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'], **kw)
        pg = await b.new_page(viewport={'width': 1200, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(PAGE)
        await pg.wait_for_function('typeof window.renderAll === "function"')
        items = await pg.evaluate('window.renderAll()')
        await b.close()
    if errs:
        print('page errors:', errs); sys.exit(1)
    os.makedirs(OUT, exist_ok=True)
    for it in items:
        data = base64.b64decode(it['url'].split(',', 1)[1])
        open(os.path.join(OUT, it['file']), 'wb').write(data)
        print(f"assets/{it['file']}  {len(data) // 1024} KB")
asyncio.run(main())
