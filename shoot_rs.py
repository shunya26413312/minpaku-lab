import time
from playwright.sync_api import sync_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A)
    pg = b.new_page(viewport={'width':1440,'height':900}, device_scale_factor=1.25)
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('http://localhost:8765/app.html', wait_until='commit'); time.sleep(22)
    # room settings dialog
    pg.evaluate("document.querySelector('[data-act=room]').click()"); time.sleep(1.2)
    r = pg.evaluate("(()=>{const r=document.querySelector('#dRoom').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
    pg.screenshot(path='shots/rs_room.png', clip={'x':r[0],'y':r[1],'width':r[2],'height':r[3]})
    pg.evaluate("document.querySelector('#dRoom').close()"); time.sleep(.5)
    # plan view
    pg.evaluate("__app.setView('plan')"); time.sleep(4)
    pg.screenshot(path='shots/rs_plan.png', clip={'x':268,'y':52,'width':869,'height':848})
    pg.evaluate("__app.setView('persp'); __app.presetCam('over', true)"); time.sleep(4)
    # library with real products + whole UI
    pg.screenshot(path='shots/rs_ui.png')
    # overlap warning: move LACK onto sofa
    ids = pg.evaluate("__app.S.items.map(i=>[i.id,i.name,i.x,i.z])")
    lack=[i for i in ids if 'LACK' in i[1]][0]; sofa=[i for i in ids if 'LYCKSELE' in i[1]][0]
    pg.evaluate(f"(()=>{{const it=__app.getItem('{lack[0]}'); it.x={sofa[2]-250}; it.z={sofa[3]}; __app.commit(); __app.select('{lack[0]}');}})()"); time.sleep(3)
    print('warn', pg.evaluate("__app.warnings().size"))
    pg.screenshot(path='shots/rs_warn.png', clip={'x':268,'y':52,'width':869,'height':848})
    b.close()
