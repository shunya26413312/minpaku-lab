import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for name, vp in [('lp_desk', {'width':1366,'height':900}), ('lp_mob', {'width':390,'height':844})]:
        pg = b.new_page(viewport=vp, device_scale_factor=1)
        pg.on('pageerror', lambda e: print('ERR', e))
        pg.goto('http://localhost:8765/index.html', wait_until='commit'); time.sleep(3)
        pg.add_style_tag(content='.rv{opacity:1!important;transform:none!important}'); pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')"); time.sleep(2)
        time.sleep(1)
        print(name, 'h', pg.evaluate('document.documentElement.scrollHeight'), 'overflowX', pg.evaluate('document.documentElement.scrollWidth') - vp['width'])
        pg.screenshot(path=f'shots/{name}.png', full_page=True)
    b.close()
