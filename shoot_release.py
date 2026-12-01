import time, base64
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    pg = b.new_page(viewport={'width':1200,'height':630})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('http://localhost:8765/index.html'); time.sleep(16)
    pg.evaluate("__app.enterPhoto(); __app.presetCam('list', true)"); time.sleep(1)
    pg.evaluate("document.querySelector('#pHud').click()"); 
    pg.add_style_tag(content='#photoBar,#hud{display:none!important}')
    time.sleep(5)
    pg.screenshot(path='shots/og_scene.png')
    # compose OGP card
    img = base64.b64encode(open('shots/og_scene.png','rb').read()).decode()
    pg2 = b.new_page(viewport={'width':1200,'height':630})
    pg2.set_content(f'''<html><body style="margin:0;font-family:'Noto Sans CJK JP','Noto Sans CJK TC',sans-serif">
    <div style="position:relative;width:1200px;height:630px;background:url(data:image/png;base64,{img}) center/cover">
      <div style="position:absolute;left:48px;top:44px;background:rgba(255,255,255,.94);border-radius:18px;padding:26px 34px;box-shadow:0 10px 40px rgba(0,0,0,.18);max-width:640px">
        <div style="display:flex;align-items:center;gap:14px;font-size:46px;font-weight:700;color:#17191c">
          <svg width="52" height="52" viewBox="0 0 24 24" fill="none"><path d="M3 10.5 12 4l9 6.5V20H3z" stroke="#17191c" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 20v-5h10v5" stroke="#2747ff" stroke-width="1.8"/><path d="M7 15h10" stroke="#2747ff" stroke-width="1.8" stroke-dasharray="1.5 2"/></svg>
          民泊レイアウトラボ</div>
        <div style="margin-top:12px;font-size:25px;line-height:1.5;color:#33373d">借りる部屋に家具を3Dで置いて、<br><b style="color:#2747ff">何人泊まれて、家具にいくらかかるか</b>を試算</div>
        <div style="margin-top:14px;font-size:17px;color:#6b7078">IKEA・ニトリの実在商品を実寸でモデル化 ・ 無料・登録不要</div>
      </div></div></body></html>''')
    time.sleep(1); pg2.screenshot(path='dist/og.png')
    pg3 = b.new_page(viewport={'width':180,'height':180})
    pg3.set_content('<body style="margin:0">'+open('dist/favicon.svg').read().replace('<svg ','<svg width="180" height="180" ')+'</body>')
    pg3.screenshot(path='dist/apple-touch-icon.png')
    # mobile
    m = b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m.on('pageerror', lambda e: print('ERR m',e))
    m.goto('http://localhost:8765/index.html'); time.sleep(16)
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
