import time
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    for name, vp, cam in [('ed_hero', (1600, 760), 'list'), ('ed_eye', (1200, 900), 'eye'), ('ed_over', (1200, 900), 'over')]:
        pg = b.new_page(viewport={'width':vp[0],'height':vp[1]}, device_scale_factor=1.5)
        pg.on('pageerror', lambda e: print('ERR',e))
        pg.goto('http://localhost:8765/app.html', wait_until='commit'); time.sleep(24)
        pg.evaluate(f"__app.enterPhoto(); __app.presetCam('{cam}', true)"); time.sleep(1)
        pg.add_style_tag(content='#photoBar,#hud,.hud,#replayBar,.toast,#warnChip{display:none!important}')
        time.sleep(7)
        pg.screenshot(path=f'shots/{name}.png')
        print(name, 'ok')
        pg.close()
    b.close()
