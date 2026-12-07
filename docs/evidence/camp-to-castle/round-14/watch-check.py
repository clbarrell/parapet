"""Use visible game controls with a stepped clock to check watches one through eight."""
import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def check(url,out):
    out.mkdir(parents=True,exist_ok=False)
    size={"width":1280,"height":720}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome",headless=True)
        page=browser.new_page(viewport=size,reduced_motion="reduce")
        origin=datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(url)
        page.clock.pause_at(origin+timedelta(seconds=5))
        page.evaluate("""() => {
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 120)
          window.cancelAnimationFrame = id => clearTimeout(id)
        }""")
        page.clock.run_for(250)
        log=[]
        canvas=page.locator("canvas")
        button=page.locator("[data-watch]")
        phase=page.locator("[data-phase]")
        dial=page.get_by_role("meter",name="Night watch progress")
        gold=page.locator("[data-gold] b").first
        forecast=page.locator(".alder-forecast strong")
        def pin(key): return page.locator(f'[data-pin="{key}"]')
        def step(ms=180): page.clock.run_for(ms)
        def capture(label):
            log.append({"event":label,"visible":page.locator("main").inner_text(),"dial":dial.get_attribute("aria-valuenow") if dial.count() else None})
            (out/"states.json").write_text(json.dumps(log,indent=2,ensure_ascii=False)+"\n")
            page.screenshot(path=out/(label+".jpg"),quality=88)
        def inspect(label):
            for _ in range(65):
                canvas.press("]")
                step()
                if pin("map-focus").locator("b").inner_text()==label:
                    canvas.press("Enter")
                    step()
                    return
            raise AssertionError(label)
        def pay(n):
            before=int(gold.inner_text())
            pin("confirm").click()
            step()
            expect(gold).to_have_text(str(before-n))
        def until(test,label,limit=220):
            for _ in range(limit):
                if test(): return
                step(380)
            raise AssertionError((label,page.locator("main").inner_text()))
        def finish(n):
            until(lambda: phase.inner_text()==f"Dawn · {n}",f"finish watch {n}")
            assert not dial.is_visible()
        try:
            page.mouse.click(484,139);step();pay(2)
            page.mouse.click(712,545);step();page.mouse.click(615,545);step();pay(1)
            button.click();step()
            expect(dial).to_be_visible()
            until(lambda:pin("threat").is_visible(),"first order")
            assert pin("threat").evaluate("e=>e.tagName")== "BUTTON"
            initial=int(dial.get_attribute("aria-valuenow"))
            capture("first-order")
            pin("threat").click();step()
            until(lambda:int(dial.get_attribute("aria-valuenow"))>initial+10,"moving night hand")
            capture("night-advances")
            finish(1)
            expect(gold).to_have_text("4")
            capture("single-night-start")
            inspect("Main tent");pay(2)
            inspect("Rough hall");pay(2)
            canvas.press("Escape");step()
            inspect("Work yard")
            action=pin("work-yard")
            expect(action).to_contain_text("Bram")
            capture("job-offer")
            action.click();step()
            expect(forecast).to_have_text("+4")
            capture("job-filled")
            button.click();step()
            expect(phase).to_have_text("On watch 2")
            finish(2)
            expect(gold).to_have_text("4")
            page.locator("[data-gold]").click()
            expect(page.locator("[data-receipt]")).to_contain_text("Bram")
            capture("two-wages")
            page.locator("[data-gold]").click()
            inspect("Track span")
            capture("raise-fence")
            pin("raise").click();step();pay(2)
            for n in range(3,8):
                before=int(gold.inner_text())
                button.click();step()
                expect(phase).to_have_text(f"On watch {n}")
                expect(gold).to_have_text(str(before))
                finish(n)
            capture("prepare-daylight")
            before=int(gold.inner_text())
            button.click();step()
            expect(phase).to_have_text("First light · 8")
            assert not dial.is_visible()
            expect(gold).to_have_text(str(before))
            button.click();step()
            expect(phase).to_have_text("Day watch 8")
            assert not dial.is_visible()
            capture("first-light")
            finish(8)
            capture("night-follows-first-light")
        finally:
            browser.close()


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("url")
    p.add_argument("out",type=Path)
    a=p.parse_args()
    check(a.url,a.out)
