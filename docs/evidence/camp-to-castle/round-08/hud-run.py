"""Play the campaign through its visible HUD and map targets in isolated Chrome."""
import argparse
import json
import re
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright, expect


def run(url, folder, opening_only=False):
    folder.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        size={"width":1280,"height":720}
        browser=pw.chromium.launch(channel="chrome",headless=True)
        ctx=browser.new_context(viewport=size,record_video_dir=folder,record_video_size=size)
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
        def confirm(project,price):
            before=gold()
            expect(pin('confirm')).to_be_visible()
            record(project+"-preview")
            page.wait_for_timeout(1300)
            click('confirm')
            expect(page.locator('[data-gold] b')).to_have_text(str(before-price))
            record(project+"-built")
            page.wait_for_timeout(850)
        def build(project,price,raised=False):
            click('common' if project in ('rough','hall') else 'plot-'+project)
            if project not in ('rough','hall'):
                if raised: page.get_by_role('button',name=re.compile('Raised shelf',re.I)).click()
                else: click('site-0')
            confirm(project,price)
        night=1
        def watch(order=False,evacuate=False):
            nonlocal night
            click('hearth')
            if order:
                pin('threat-post').wait_for(timeout=70000)
                record(f'watch-{night}-cue')
                click('threat-post')
                page.wait_for_timeout(1000)
                record(f'watch-{night}-order')
            if evacuate:
                pin('shelter-all').wait_for(timeout=90000)
                record('residents-outside')
                click('shelter-all')
                page.wait_for_timeout(1800)
                record('evacuation')
            expect(page.locator('[data-phase]')).to_have_text(re.compile(rf'Dawn\s*·\s*{night}$'),timeout=150000)
            record('dawn-'+str(night))
            if night in (8,9,18):
                page.locator('[data-gold]').click()
                record('income-'+str(night))
                page.locator('[data-gold]').click()
            click('hearth')
            night+=1
        def afford(cost):
            while gold()<cost: watch()
        def repair(span):
            if pin('damage-'+span).is_visible():
                afford(1);click('damage-'+span);confirm('repair-'+span,1)
        try:
            page.goto(url)
            expect(pin('hearth')).to_be_visible(timeout=20000)
            page.wait_for_timeout(1200)
            record('camp')
            if opening_only:
                page.wait_for_timeout(1500)
                build('rough',2)
                page.wait_for_timeout(1150)
                click('hearth');record('watch-start')
                page.wait_for_timeout(2500);record('watch')
                return
            build('yard',2)
            canvas=page.locator('canvas')
            canvas.press('e');canvas.press('c')
            watch();build('rough',2)
            watch();build('hall',2)
            watch();click('fence');click('line-meadow');confirm('low-fence',2)
            watch();click('raise');confirm('palisade',2);build('cottage',4)
            watch();click('choose-gate');click('pick-span-track');confirm('track-gate',1)
            watch();record('timber-yard')
            build('mason',3)
            watch();repair('track');afford(4)
            if pin('gate-post').is_visible():
                click('gate-post')
                page.wait_for_timeout(13000)
            click('gate');click('stonegate');confirm('gatehouse',4)
            watch(order=True)
            for span in ('back','west','track','meadow'):
                afford(4);repair(span);afford(3)
                if not pin('masonry').is_visible(): click('gate')
                click('masonry');click('pick-span-'+span);confirm('stone-'+span,3)
            expect(page.locator('[data-stage]')).to_have_text('Stone curtain')
            record('closed-circuit')
            afford(4);build('hold',4,raised=True)
            afford(5);click('hold');click('refuge-shell');confirm('shell-keep',5)
            afford(5);build('stores',5)
            afford(3);click('hold');click('refuge-fit');confirm('fit-out',3)
            expect(page.locator('[data-stage]')).to_have_text('Developed Castle')
            record('developed-castle')
            while night<18: watch(order=True)
            click('gate');click('toggle-gate')
            canvas.press('r')
            page.wait_for_timeout(23500)
            record('open-gate')
            watch(evacuate=True)
            record('settlement-after-breach')
        finally:
            if errors: (folder/'page-errors.json').write_text(json.dumps(errors,indent=2))
            if page.locator('main').count():
                page.screenshot(path=folder/'last-view.jpg',quality=86)
                (folder/'last-view.txt').write_text(page.locator('main').inner_text())
            video=page.video
            ctx.close()
            Path(video.path()).rename(folder/'ordinary.webm')
            browser.close()
        assert not errors,errors


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output',type=Path)
    parser.add_argument('--opening',action='store_true')
    args=parser.parse_args()
    run(args.url,args.output,args.opening)
