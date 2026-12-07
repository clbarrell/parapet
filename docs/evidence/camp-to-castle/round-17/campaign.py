"""Play the campaign through its visible HUD and map targets in isolated Chrome."""
import argparse
import json
import re
from pathlib import Path
from datetime import datetime,timedelta,timezone
from time import monotonic
from playwright.sync_api import sync_playwright, expect


def run(url, folder, opening_only=False):
    folder.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        size={"width":1280,"height":720}
        browser=pw.chromium.launch(channel="chrome",headless=True)
        ctx=browser.new_context(viewport=size,reduced_motion="no-preference")
        page=ctx.new_page()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        clock=monotonic()
        steps=[]
        def pin(key):
            return page.locator(f'[data-pin="{key}"]')
        def gold():
            return int(page.locator('[data-gold] b').inner_text())
        def record(name,still=True):
            steps.append({"event":name,"seconds":round(monotonic()-clock,2),"visible":page.locator("main").inner_text(),"gold":gold()})
            (folder/"actions.json").write_text(json.dumps(steps,indent=2)+"\n")
            if still:
                page.screenshot(path=folder/(name+".jpg"),quality=87)
        def click(key):
            pin(key).click(timeout=5500)
        canvas=page.locator("canvas")
        def inspect(name):
            seen=[]
            for _ in range(75):
                canvas.press("]")
                current=pin("map-focus").locator("b").inner_text(timeout=1800)
                if current==name:
                    canvas.press("Enter")
                    return
                if current in seen and len(seen)>30: break
                seen.append(current)
            raise AssertionError(f"Cannot find {name!r} on the map: {seen}")
        def inspect_span(span):
            names={"west":"River span","meadow":"Meadow span","back":"Back span","track":"Track span"}
            if span=="track" and night>=7:
                inspect("Timber gate" if night<=8 and "Mixed masonry" not in page.locator("[data-stage]").inner_text() else "Stone gatehouse")
            else: inspect(names[span])
        def choice(name=None):
            if name:
                seen=[]
                for _ in range(32):
                    canvas.press("]")
                    text=pin("build-instruction").locator("b").inner_text()
                    if text.startswith(name): break
                    if text in seen: raise AssertionError((name,seen))
                    seen.append(text)
                else: raise AssertionError((name,seen))
            canvas.press("Enter")
        def confirm(project,price):
            before=gold()
            expect(pin('confirm')).to_be_visible()
            record(project+"-preview")
            page.clock.run_for(1300)
            click('confirm')
            expect(page.locator('[data-gold] b')).to_have_text(str(before-price))
            record(project+"-built")
            page.clock.run_for(450)
            if project in ("hall","palisade","track-gate","gatehouse","stone-back","shell-keep","fit-out"):
                record(project+"-in-progress")
            page.clock.run_for(1900)
        def build(project,price,raised=False):
            names={"rough":"Main tent","hall":"Rough hall","yard":"Timber stack","cottage":"Cottage","second":"Second cottage",
                   "mason":"Mason’s yard","hold":"Timber strongpoint","stores":"Stores"}
            inspect(names[project])
            if project not in ('rough','hall'):
                if pin('change-site').is_visible():
                    click('change-site')
                choice('Raised shelf' if raised else None)
            confirm(project,price)
        night=1
        def until_visible(locator):
            for _ in range(120):
                if locator.is_visible(): return
                page.clock.run_for(500)
            raise AssertionError("Watch cue failed to appear")
        def watch(order=False,evacuate=False):
            nonlocal night
            canvas.press('Space')
            if order:
                until_visible(pin('threat'))
                record(f'watch-{night}-cue')
                if pin('threat').evaluate("e=>e.tagName==='BUTTON'"): click('threat')
                page.clock.run_for(1000)
                record(f'watch-{night}-order')
            if evacuate:
                until_visible(pin('shelter-all'))
                record('residents-outside')
                click('shelter-all')
                page.clock.run_for(1800)
                record('evacuation')
            for _ in range(200):
                if page.locator('[data-phase]').inner_text()==f'Dawn · {night}': break
                page.clock.run_for(500)
            expect(page.locator('[data-phase]')).to_have_text(re.compile(rf'Dawn\s*·\s*{night}$'),timeout=150000)
            record('dawn-'+str(night))
            if night in (8,9,18):
                page.locator('[data-gold]').click()
                record('income-'+str(night))
                page.locator('[data-gold]').click()
            if page.locator('[data-watch]').inner_text().strip().lower().startswith('prepare'):
                canvas.press('Space')
            night+=1
        def afford(cost):
            while gold()<cost: watch()
        def repair(span):
            inspect_span(span)
            if pin('repair-span').is_visible():
                afford(1);click('repair-span');confirm('repair-'+span,1)
        try:
            origin=datetime.now(timezone.utc)
            page.clock.install(time=origin)
            page.goto(url)
            page.clock.pause_at(origin+timedelta(seconds=5))
            page.evaluate("""()=>{window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),100);
                                  window.cancelAnimationFrame=id=>clearTimeout(id)}""")
            expect(page.locator('[data-gold] b')).to_have_text('4',timeout=20000)
            page.clock.run_for(1200)
            record('camp')
            if opening_only:
                page.clock.run_for(1500)
                build('rough',2)
                page.clock.run_for(1150)
                canvas.press('Space');record('watch-start')
                page.clock.run_for(2500);record('watch')
                return
            build('yard',2)
            canvas=page.locator('canvas')
            canvas.press('e');canvas.press('c')
            watch();build('rough',2)
            watch();build('hall',2)
            watch();inspect('Lay low fence');choice('Wide meadow yard');confirm('low-fence',2)
            watch();inspect_span('track');click('raise');confirm('palisade',2);build('cottage',4)
            watch();inspect_span('track');click('span-gate');choice('Track span');confirm('track-gate',1)
            watch();record('timber-yard')
            afford(4);build('second',4)
            expect(page.locator('[data-folk] b')).to_have_text('4/5')
            afford(3);build('mason',3)
            watch();repair('track');afford(4)
            canvas.press('g')
            page.clock.run_for(13000)
            inspect('Timber gate');click('stonegate');confirm('gatehouse',4)
            watch(order=True)
            for span in ('back','west','track','meadow'):
                afford(4);repair(span);afford(3)
                inspect('Mason’s yard')
                click('masonry');choice({'west':'River span','meadow':'Meadow span','back':'Back span','track':'Track span'}[span]);confirm('stone-'+span,3)
            expect(page.locator('[data-stage]')).to_have_text('Stone curtain')
            record('closed-circuit')
            afford(4);build('hold',4,raised=True)
            afford(5);inspect('Timber strongpoint');click('refuge-shell');confirm('shell-keep',5)
            afford(5);build('stores',5)
            afford(3);inspect('Shell keep');click('refuge-fit');confirm('fit-out',3)
            expect(page.locator('[data-stage]')).to_have_text('Developed Castle')
            expect(page.locator('[data-folk] b')).to_have_text('5/5')
            record('developed-castle')
            while night<18: watch(order=True)
            inspect('Stone gatehouse')
            if pin('toggle-gate').is_visible(): click('toggle-gate')
            canvas.press('r')
            page.clock.run_for(23500)
            record('open-gate')
            watch(evacuate=True)
            record('settlement-after-breach')
        finally:
            if errors: (folder/'page-errors.json').write_text(json.dumps(errors,indent=2))
            if page.locator('main').count():
                page.screenshot(path=folder/'last-view.jpg',quality=86)
                (folder/'last-view.txt').write_text(page.locator('main').inner_text())
            ctx.close()
            browser.close()
        assert not errors,errors


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output',type=Path)
    parser.add_argument('--opening',action='store_true')
    args=parser.parse_args()
    run(args.url,args.output,args.opening)
