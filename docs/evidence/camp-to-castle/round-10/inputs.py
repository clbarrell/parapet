"""Exercise paid placement, cancellation, orbiting and turning from a fresh ordinary camp."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check(url, out):
    out.mkdir(parents=True, exist_ok=False)
    log = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        for kind in ("mouse", "touch", "keyboard"):
            touch = kind == "touch"
            width, height = (390, 844) if touch else (1280, 720)
            ctx = browser.new_context(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch)
            page = ctx.new_page()
            page.goto(url)
            gold = page.locator("[data-gold] b")
            canvas = page.locator("canvas")
            pin = lambda key: page.locator(f'[data-pin="{key}"]')
            expect(gold).to_have_text("2")
            page.wait_for_timeout(1000)
            def record(event):
                log.append({"device":kind, "event":event, "gold":gold.inner_text(), "visible":page.locator("main").inner_text()})
                (out/"results.json").write_text(json.dumps(log,indent=2)+"\n")
                page.screenshot(path=out/(kind+"-"+event+".jpg"),quality=87)
            def click(point):
                assert page.evaluate("p=>document.elementFromPoint(...p)?.tagName",list(point))=="CANVAS", point
                if touch: page.touchscreen.tap(*point)
                else: page.mouse.click(*point)
            def start():
                if kind!="keyboard":
                    click((179,328) if touch else (484,139))
                else:
                    for _ in range(30):
                        canvas.press("]")
                        if pin("map-focus").locator("b").inner_text()=="Work yard": break
                    else: raise AssertionError("No Work yard target")
                    canvas.press("Enter")
                    if pin("build-instruction").is_visible(): canvas.press("Enter")
                expect(pin("quote")).to_contain_text("Work yard")
            start()
            if kind=="mouse":
                pin("change-site").click()
                click((200,60))
                expect(pin("quote")).to_contain_text("open bluff")
                click((159,117))
                expect(gold).to_have_text("2")
                record("rejected")
                canvas.press("Escape")
                expect(pin("quote")).not_to_be_visible()
                expect(gold).to_have_text("2")
                record("cancelled")
                start()
                # Orbit with an actual camera drag. Releasing the drag must leave the ghost unpaid.
                page.mouse.move(800,500)
                page.mouse.down(button="left")
                page.mouse.move(870,508,steps=10)
                page.mouse.up(button="left")
                page.wait_for_timeout(900)
                expect(gold).to_have_text("2")
                expect(pin("quote")).to_be_visible()
                record("after-orbit")
                page.mouse.move(600,360,steps=12)
                expect(pin("confirm")).to_be_visible()
                click((600,360))
            elif touch:
                pin("turn-building").tap()
                expect(gold).to_have_text("2")
                record("turned")
                click((247,421))
            else:
                canvas.press("]")
                canvas.press("]")
                expect(gold).to_have_text("2")
                record("turned")
                canvas.press("Enter")
            expect(gold).to_have_text("0")
            expect(pin("quote")).not_to_be_visible()
            record("built")
            ctx.close()
        browser.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    check(args.url,args.output)
