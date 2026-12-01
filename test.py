import sys, time
from playwright.sync_api import sync_playwright

out = sys.argv[1] if len(sys.argv) > 1 else 'shots'
import os; os.makedirs(out, exist_ok=True)
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    pg.goto('file:///home/claude/minpaku/dist/index.html')
    time.sleep(6)
    pg.screenshot(path=f'{out}/1_overview.png')
    pg.evaluate("__app.presetCam('list', true)"); time.sleep(2)
    pg.screenshot(path=f'{out}/2_listing.png')
    pg.evaluate("__app.setView('plan')"); time.sleep(1.5)
    pg.screenshot(path=f'{out}/3_plan.png')
    # select sofa in plan
    pg.evaluate("__app.select(__app.S.items.find(i=>i.type==='sofabed').id)"); time.sleep(1)
    pg.screenshot(path=f'{out}/4_plan_sel.png')
    # drag sofa via mouse in plan view
    box = pg.evaluate("""(()=>{const it=__app.S.items.find(i=>i.type==='sofabed');const v=new (__app.cam().position.constructor)(it.x/1000,0,it.z/1000).project(__app.cam());const r=__app.canvas.getBoundingClientRect();return [r.left+(v.x+1)/2*r.width, r.top+(1-v.y)/2*r.height]})()""")
    pg.mouse.move(box[0], box[1]); pg.mouse.down(); pg.mouse.move(box[0]-150, box[1]+40, steps=8); pg.mouse.up(); time.sleep(1)
    pg.screenshot(path=f'{out}/5_dragged.png')
    pg.evaluate("__app.setView('persp'); __app.presetCam('over', true); __app.select(null)"); time.sleep(1)
    pg.evaluate("__app.openReplay()"); time.sleep(4)
    pg.screenshot(path=f'{out}/6_replay.png')
    pg.evaluate("__app.closeReplay(); __app.enterPhoto()"); time.sleep(0.5)
    pg.select_option('#pAspect', '0.5625'); time.sleep(1.5)
    pg.screenshot(path=f'{out}/7_photo.png')
    pg.evaluate("__app.exitPhoto()")
    pg.set_viewport_size({'width': 390, 'height': 800}); time.sleep(1.5)
    pg.screenshot(path=f'{out}/8_mobile.png')
    b.close()
print('\n'.join(logs[:40]))
