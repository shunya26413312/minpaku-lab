import time, base64
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    # mobile
    m = b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m.on('pageerror', lambda e: print('ERR m',e))
    m.goto('http://localhost:8765/index.html', wait_until='commit'); time.sleep(25)
    m.screenshot(path='shots/m_main.png')
    m.evaluate("document.querySelector('#bAbout').click()"); time.sleep(1)
    m.screenshot(path='shots/m_about.png')
    m.evaluate("document.querySelector('#dAbout').close(); document.querySelector('#tglLib').click()"); time.sleep(1)
    m.screenshot(path='shots/m_lib.png')
    m.evaluate("document.querySelector('#tglLib').click(); document.querySelector('#tglInsp').click()"); time.sleep(1)
    m.screenshot(path='shots/m_insp.png')
    print('header overflow', m.evaluate("(()=>{const h=document.querySelector('header');return [h.scrollWidth,h.clientWidth]})()"))
    print('doc overflow', m.evaluate("[document.documentElement.scrollWidth, innerWidth]"))
    b.close()
