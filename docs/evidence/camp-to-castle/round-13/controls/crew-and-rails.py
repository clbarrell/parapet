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
        for route in ('crew',):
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
            focus('Work yard'); pay(2)
            focus('Lay low fence')
            focus('Track yard · 1 gold',True); pay(1)
            pick('Nell'); focus('Work yard')
            pin('work-yard').click();page.clock.run_for(400)
            settle(1,3)
            focus('Cottage'); pay(4)
            settle(2,3)
            focus('Main tent')
            expect(pin('quote')).to_contain_text('Rough hall · 2 gold')
            pay(2)
            settle(3,4)
            focus('Rough hall')
            expect(pin('quote')).to_contain_text('Second work yard job')
            shot('hall-quote')
            pay(2)
            expect(page.locator('.alder-notice')).to_contain_text('Second yard job open')
            expect(expected).to_have_text('+4')
            focus('Timber hall')
            expect(pin('object-name')).to_contain_text('Two work yard jobs')
            expect(pin('inspect-fence')).to_be_visible()
            pin('inspect-yard').click()
            expect(pin('object-name')).to_contain_text('1 job open')
            expect(pin('inspect-fence')).to_be_visible()
            shot('yard-choice')

            pick('Bram'); focus('Work yard')
            pin('work-yard').click();page.clock.run_for(400)
            expect(pin('resident')).to_contain_text('Working at the yard')
            expect(expected).to_have_text('+5')
            focus('Work yard')
            expect(pin('object-name')).to_contain_text('Nell +1 · Bram +1')
            shot('two-workers')
            press('c')
            expect(expected).to_have_text('+4')
            expect(page.locator('.alder-notice')).to_contain_text('−1 gold expected at dawn')
            shot('guard-cost')
            pin('work-yard').click()
            page.clock.run_for(400)
            expect(expected).to_have_text('+5')
            settle(4,5)
            page.locator('[data-gold]').click()
            expect(page.locator('[data-receipt]')).to_contain_text('Work yard · Nell +1')
            expect(page.locator('[data-receipt]')).to_contain_text('Work yard · Bram +1')
            expect(page.locator('[data-receipt]')).to_contain_text('Cottage work · Rowan +1')
            shot('two-payments')
            page.locator('[data-gold]').click()

            press('Escape')
            press('Escape')
            focus('Timber hall')
            pin('inspect-fence').click()
            expect(pin('raise')).to_have_text('Raise fence · 2 gold')
            shot('fence-highlight')
            pin('raise').click()
            expect(pin('quote')).to_contain_text('Bank and palisade · 2 gold')
            expect(pin('quote')).to_contain_text('Raise the whole line')
            funds=int(gold.inner_text())
            shot('fence-preview')
            pin('cancel').click()
            expect(gold).to_have_text(str(funds))
            if pin('span-name').count(): press('Escape')
            press('Escape')
            shot('find-rails')
            # The second quote starts by selecting physical scene geometry.
            letters=[]
            for x,y in [(827,541),(852,519),(861,496),(899,532),(881,452),(791,537),(900,481)]:
                page.mouse.move(x,y);page.clock.run_for(216)
                if pin('object-hint').count() and 'rails' in pin('object-hint').inner_text():
                    print('physical rails',x,y,pin('object-hint').inner_text(),flush=True)
                    page.mouse.click(x,y)
                    break
            else: raise AssertionError('Could not pick physical rails')
            expect(pin('raise')).to_be_visible()
            pin('raise').click();pay(2)
            expect(page.locator('[data-stage]')).to_have_text('Timber yard')
            shot('raised-original-line')
            assert not errors,errors
            page.close()
        browser.close()
