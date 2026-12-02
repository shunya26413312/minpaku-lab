import time
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    pg = b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('http://localhost:8765/app.html', wait_until='commit'); time.sleep(22)
    print('total', pg.text_content('#hTotal'), 'sleeps', pg.text_content('#hSleeps'))
    print('warn', pg.evaluate("__app.warnings().size"))
    pg.screenshot(path='shots/lp2_hero.png')
    pg.evaluate("document.querySelector('[data-act=supplies]').click()"); time.sleep(1.2)
    pg.screenshot(path='shots/lp2_sup.png')
    # change a qty and toggle to check totals update
    before = pg.text_content('#supTotal')
    pg.evaluate("const i=document.querySelector('tr[data-sid=smartlock] input[data-k=on]'); i.click();"); time.sleep(.5)
    print('sup', before, '->', pg.text_content('#supTotal'), 'hud', pg.text_content('#hTotal'))
    pg.evaluate("document.querySelector('#supReset').click(); document.querySelector('#dSupplies').close()"); time.sleep(.5)
    pg.click('#cats button:has-text(\"家電\")'); time.sleep(2.5)
    pg.screenshot(path='shots/lp2_lib.png')
    pg.evaluate("__app.addItem && __app.addItem('fridge')"); time.sleep(3)
    pg.screenshot(path='shots/lp2_fridge.png')
    b.close()
