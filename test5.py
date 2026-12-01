import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.on('console', lambda m: m.type=='error' and print('CONSOLE',m.text))
    pg.goto('http://localhost:8765/index.html'); time.sleep(16)
    print('warnings', pg.evaluate("[...__app.warnings().entries()].map(([k,v])=>[__app.getItem(k)?.name,v])"))
    print('sleeps', pg.evaluate("__app.S.items.reduce((a,i)=>a+(+i.sleeps||0),0)"))
    print('items', pg.evaluate("__app.S.items.map(i=>i.name+'@'+i.x+','+i.z+' '+i.w+'x'+i.d+' r'+i.rot)"))
    pg.click('#cats button:nth-child(2)'); time.sleep(3)
    pg.screenshot(path='shots/d_overview.png')
    pg.evaluate("__app.enterPhoto(); __app.presetCam('list', true)"); time.sleep(5)
    pg.screenshot(path='shots/d_listing.png')
    b.close()
