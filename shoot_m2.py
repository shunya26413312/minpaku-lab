import time
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    m = b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m.on('pageerror', lambda e: print('ERR',e))
    m.goto('http://localhost:8765/index.html', wait_until='commit'); time.sleep(25)
    print('header', m.evaluate("(()=>{const h=document.querySelector('header');return [h.scrollWidth,h.clientWidth]})()"))
    m.tap('#bMore'); time.sleep(.6); m.screenshot(path='shots/m_menu.png')
    m.tap('#bAbout'); time.sleep(.6)
    print('about open', m.evaluate("document.querySelector('#dAbout').open"), 'menu closed', m.evaluate("!document.querySelector('header').classList.contains('more')"))
    m.evaluate("document.querySelector('#dAbout').close()")
    m.tap('#bMore'); time.sleep(.3); m.tap('#bMore'); time.sleep(.3)
    print('toggle closes', m.evaluate("!document.querySelector('header').classList.contains('more')"))
    d = b.new_page(viewport={'width':1440,'height':900})
    d.goto('http://localhost:8765/index.html', wait_until='commit'); time.sleep(20)
    d.screenshot(path='shots/d_header.png', clip={'x':0,'y':0,'width':1440,'height':60})
    print('desktop more hidden', d.evaluate("getComputedStyle(document.querySelector('#bMore')).display"))
    b.close()
