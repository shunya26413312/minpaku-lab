import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1200,'height':800})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file:///home/claude/minpaku/dist/index.html'); time.sleep(4)
    pg.evaluate("__app.setBA(true)")
    for i in range(4):
        time.sleep(.7); print(pg.evaluate("JSON.stringify(__app.ba)"), pg.evaluate("[...__app.roots.values()].filter(r=>r.visible).length"))
    b.close()
