"""Exercise scenery picking, cancellation, orders, focus and touch from a clean camp."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def check(url, output):
    output.mkdir(parents=True,exist_ok=False)
    results=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome",headless=True)
        for device,width,height,touch in (("desktop",1280,720,False),("phone",390,844,True)):
            context=browser.new_context(viewport={"width":width,"height":height},has_touch=touch,is_mobile=touch)
            page=context.new_page()
            page.goto(url)
            pin=lambda k:page.locator(f'[data-pin="{k}"]')
            expect(pin("hearth")).to_be_visible()
            page.wait_for_timeout(1200)
            read=lambda:page.locator("main").inner_text()
            def record(event):
                results.append({"device":device,"event":event,"visible":read()})
                (output/"actions.json").write_text(json.dumps(results,indent=2)+"\n")
                page.screenshot(path=output/(device+"-"+event+".jpg"),quality=87)
            def scene_click(x,y,button="left"):
                tag=page.evaluate("([x,y])=>document.elementFromPoint(x,y)?.tagName",[x,y])
                assert tag=="CANVAS",(x,y,tag)
                if touch: page.touchscreen.tap(x,y)
                else: page.mouse.click(x,y,button=button)
            if not touch:
                scene_click(737,249)
                expect(pin("quote")).to_contain_text("Rough hall")
                expect(pin("quote")).to_contain_text("2 gold")
                record("tent-roof")
                page.keyboard.press("Escape")
                scene_click(795,401)
                expect(pin("build-instruction")).to_contain_text("Work yard")
                scene_click(200,60)
                expect(pin("quote")).to_be_visible()
                expect(pin("confirm")).to_have_count(0)
                record("invalid-site")
                page.keyboard.press("Escape")
                expect(page.locator("[data-gold] b")).to_have_text("2")
                scene_click(602,397)
                expect(pin("resident")).to_contain_text("Maud")
                scene_click(920,480,"right")
                expect(pin("destination")).to_contain_text("Maud")
                record("right-click-order")
                scene_click(1035,488)
                expect(pin("resident")).to_have_count(0)
                scene_click(634,369)
                expect(pin("hearth")).to_have_count(0)
                record("start-at-fire")
            else:
                # Real tap on the visible main tent roof and then on its contextual control.
                scene_click(280,389)
                expect(pin("quote")).to_contain_text("Rough hall")
                pin("cancel").tap()
                expect(page.locator("[data-gold] b")).to_have_text("2")
                pin("common").tap()
                pin("confirm").tap()
                expect(page.locator("[data-gold] b")).to_have_text("0")
                record("touch-upgrade")
            context.close()
        page=browser.new_page(viewport={"width":1280,"height":720})
        page.goto(url)
        expect(page.locator('[data-pin="common"]')).to_be_visible()
        for _ in range(12):
            page.keyboard.press("Tab")
            if page.locator('[data-pin="common"]').evaluate("(e)=>e===document.activeElement"): break
        expect(page.locator('[data-pin="common"]')).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.locator('[data-pin="confirm"]')).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.locator("[data-gold] b")).to_have_text("0")
        results.append({"device":"keyboard","event":"tab-to-tent-and-confirm","visible":page.locator("main").inner_text()})
        (output/"actions.json").write_text(json.dumps(results,indent=2)+"\n")
        browser.close()


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("url");p.add_argument("output",type=Path)
    args=p.parse_args();check(args.url,args.output)
