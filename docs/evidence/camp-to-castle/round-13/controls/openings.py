from datetime import datetime,timedelta,timezone
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import sys
from threading import Thread
from playwright.sync_api import sync_playwright, expect

dist, root = map(Path, sys.argv[1:])
root.mkdir(parents=True, exist_ok=False)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=dist)) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        for route in ('cottage','yard'):
            page=browser.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce')
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            t=datetime.now(timezone.utc)
            page.clock.install(time=t)
            page.goto(url)
            page.clock.pause_at(t+timedelta(seconds=5))
            page.evaluate('''() => {
                window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()),200);
                window.cancelAnimationFrame = id => clearTimeout(id);
            }''')
            page.clock.run_for(450)
            canvas=page.locator('canvas')
            gold=page.locator('[data-gold] b')
            expected=page.locator('.alder-forecast strong')
            phase=page.locator('[data-phase]')
            watch=page.locator('[data-watch]')
            beds=page.locator('[data-folk] b')
            def pin(key): return page.locator(f'[data-pin={key}]')
            def press(key): canvas.press(key);page.clock.run_for(216)
            def shot(name):
                page.clock.run_for(230)
                page.screenshot(path=root/f'{route}-{name}.jpg',quality=88)
            def focus(name,while_building=False):
                locator=pin('build-instruction' if while_building else 'map-focus').locator('b')
                for i in range(30):
                    press(']')
                    if locator.count() and locator.text_content()==name:
                        press('Enter')
                        return
                raise AssertionError(name)
            def pay(cost):
                before=int(gold.inner_text())
                pin('confirm').click()
                page.clock.run_for(220)
                expect(gold).to_have_text(str(before-cost))
            def pick(name):
                for i in range(8):
                    press('e')
                    if pin('resident').locator('b').text_content()==name: return
                raise AssertionError(name)
            def settle(n,payment):
                before=int(gold.inner_text())
                if n>1: watch.click()
                watch.click()
                expect(phase).to_have_text(f'On watch {n}')
                assert not watch.is_visible()
                for i in range(100):
                    if phase.inner_text()==f'Dawn · {n}': break
                    page.clock.run_for(600)
                else: raise AssertionError(phase.inner_text())
                expect(gold).to_have_text(str(before+payment))
                print(route,'Dawn',n,'paid',payment,'balance',gold.inner_text(),'beds',beds.inner_text(),'forecast',expected.inner_text(),flush=True)
            expect(gold).to_have_text('4')
            expect(beds).to_have_text('3/3')
            expect(expected).to_have_text('+2')
            shot('opening')
            if route=='cottage':
                page.mouse.move(558,239)
                expect(pin('object-hint')).to_contain_text('Cottage')
                page.mouse.click(558,239)
                expect(pin('quote')).to_contain_text('Cottage · 4 gold')
                pay(4)
                expect(beds).to_have_text('3/4')
                settle(1,2)
                expect(pin('arrival-Rowan')).to_contain_text('Cottage work')
                expect(expected).to_have_text('+3')
                shot('rowan-arrives')
                pick('Rowan')
                press('c')
                expect(expected).to_have_text('+2')
                expect(page.locator('.alder-notice')).to_contain_text('Rowan ordered to guard the grain')
                shot('rowan-guard')
                press('h')
                expect(expected).to_have_text('+3')
                settle(2,3)
                for i in range(30):
                    press(']')
                    if pin('map-focus').count() and pin('map-focus').locator('b').text_content()=='Second cottage': break
                else: raise AssertionError('No second cottage stake')
                x,y=pin('map-focus').evaluate('''node => {
                  const box=node.getBoundingClientRect()
                  const theta=parseFloat(node.style.getPropertyValue('--bearing'))*Math.PI/180
                  const d=parseFloat(node.style.getPropertyValue('--stem'))
                  return [box.left+box.width/2-Math.sin(theta)*d,box.top+box.height/2+Math.cos(theta)*d]
                }''')
                press('Escape')
                press('Escape')
                shot('second-cottage-stake')
                print('projected second cottage anchor',round(x),round(y),flush=True)
                for dx,dy in [(dx,dy) for dx in (0,-7,7,-14,14,-28,28) for dy in (6,12,0,-6,18,-12,-18,24,-24)]:
                    page.mouse.move(x+dx,y+dy)
                    if pin('object-hint').count() and pin('object-hint').locator('b').text_content()=='Second cottage':
                        print('second cottage hover before purchase',round(x+dx),round(y+dy),flush=True)
                        page.mouse.click(x+dx,y+dy)
                        break
                else: raise AssertionError('Second cottage hover absent')
                expect(pin('quote')).to_contain_text('Second cottage · 4 gold')
                press(']')
                press('Enter')
                expect(pin('quote')).to_have_count(0)
                expect(gold).to_have_text('1')
                expect(pin('object-hint')).to_have_count(0)
                expect(beds).to_have_text('4/5')
                settle(3,3)
                expect(pin('arrival-Tess')).to_contain_text('Cottage work')
                expect(beds).to_have_text('5/5')
                shot('tess-arrives')
                expect(expected).to_have_text('+4')
            else:
                focus('Work yard'); pay(2)
                focus('Lay low fence')
                focus('Track yard · 1 gold',True);pay(1)
                expect(gold).to_have_text('1')
                pick('Nell'); focus('Work yard')
                pin('work-yard').click();page.clock.run_for(350)
                expect(pin('resident')).to_contain_text('Working at the yard')
                expect(expected).to_have_text('+3')
                shot('work-assigned')
                settle(1,3)
                focus('Cottage');pay(4)
                settle(2,3)
                expect(pin('arrival-Rowan')).to_contain_text('Cottage work')
                settle(3,4)
                expect(expected).to_have_text('+4')
            page.locator('[data-gold]').click()
            expect(page.locator('[data-receipt]')).to_contain_text('Cottage work · Rowan +1')
            if route=='cottage':
                expect(page.locator('[data-receipt]')).to_contain_text('Tess at cottage +1')
            else:
                expect(page.locator('[data-receipt]')).to_contain_text('Work yard · Nell +1')
            shot('dawn-receipt')
            assert not errors,errors
            page.close()
        phone=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        phone.goto(url);expect(phone.locator('.alder-forecast strong')).to_have_text('+2')
        phone.screenshot(path=root/'phone-opening.jpg',quality=88)
        browser.close()
