import time
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    pg = b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('http://localhost:8765/app.html', wait_until='commit'); time.sleep(22)
    print('total', pg.text_content('#hTotal'))
    pg.screenshot(path='shots/lp3_hero.png')
    pg.evaluate("document.querySelector('[data-act=supplies]').click()"); time.sleep(1.2)
    box = pg.evaluate("(()=>{const r=document.querySelector('#dSupplies').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
    print('dlg', box)
    pg.screenshot(path='shots/lp3_sup.png', clip={'x':box[0],'y':box[1],'width':box[2],'height':box[3]})
    b.close()
