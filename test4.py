import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.on('console', lambda m: m.type=='error' and print('CONSOLE',m.text))
    pg.goto('http://localhost:8765/index.html'); time.sleep(12)
    print('warnings', pg.evaluate("__app.warnings().size"), 'sleeps', pg.evaluate("__app.S.items.reduce((a,i)=>a+(+i.sleeps||0),0)"))
    pg.click('#cats button:nth-child(2)'); time.sleep(1)
    pg.evaluate("__app.select(__app.S.items.find(i=>i.type==='glb').id)"); time.sleep(2)
    pg.screenshot(path='shots/c_overview.png')
    pg.evaluate("__app.select(null); __app.enterPhoto(); __app.presetCam('list', true)"); time.sleep(4)
    pg.screenshot(path='shots/c_listing.png')
    b.close()
