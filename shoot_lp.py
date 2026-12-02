import time
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    pg = b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('http://localhost:8765/app.html', wait_until='commit'); time.sleep(20)
    pg.evaluate("__app.setView('plan')"); time.sleep(4)
    pg.screenshot(path='shots/lp_plan.png')
    pg.evaluate("__app.setView('persp'); __app.presetCam('eye', true)"); time.sleep(5)
    pg.screenshot(path='shots/lp_eye.png')
    b.close()
