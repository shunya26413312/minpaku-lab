import time
from playwright.sync_api import sync_playwright
logs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    pg.goto('file:///home/claude/minpaku/dist/index.html'); time.sleep(5)
    print('warnings', pg.evaluate("__app.warnings().size"))
    pg.evaluate("__app.setView('plan')"); time.sleep(1.5); pg.screenshot(path='shots/b_plan.png')
    pg.evaluate("__app.setView('persp'); __app.enterPhoto(); __app.presetCam('list', true)"); time.sleep(.5)
    pg.select_option('#pAspect','1.5'); time.sleep(2); pg.screenshot(path='shots/b_photo.png')
    pg.click('#pShot'); time.sleep(2); pg.screenshot(path='shots/b_still.png')
    pg.keyboard.press('Escape'); pg.evaluate("__app.exitPhoto(); __app.presetCam('over',true); __app.setBA(true)"); time.sleep(2.5); pg.screenshot(path='shots/b_before.png')
    pg.evaluate("__app.setBA(false)"); time.sleep(2.5)
    # add an item via library click & undo
    n0=pg.evaluate("__app.S.items.length"); pg.click('.card[data-k="bunk"]'); time.sleep(1)
    n1=pg.evaluate("__app.S.items.length"); pg.keyboard.press('Control+z'); time.sleep(.5); n2=pg.evaluate("__app.S.items.length")
    print('add/undo', n0,n1,n2)
    pg.set_viewport_size({'width':390,'height':800}); time.sleep(1.5); pg.screenshot(path='shots/b_mobile.png')
    b.close()
print('\n'.join(logs))
