"""Test the visible camp, the map keyboard, and ray picking before and after a camera orbit."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check(url, folder):
    folder.mkdir(parents=True, exist_ok=False)
    events = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        for label, size, first_sign, turned_sign in [
                ("mouse", (1280,720), (711,546), (552,543)),
                ("touch", (390,844), (282,502), (211,515))]:
            touch = label == "touch"
            ctx = browser.new_context(viewport=dict(zip(("width","height"),size)),
                                      is_mobile=touch, has_touch=touch)
            page = ctx.new_page()
            page.goto(url)
            canvas = page.locator("canvas")
            pin = lambda key: page.locator(f'[data-pin="{key}"]')
            gold = page.locator("[data-gold] b")
            def record(action, extra=None):
                events.append({"device":label,"event":action,"visible":page.locator("main").inner_text(),**(extra or {})})
                (folder/"inputs.json").write_text(json.dumps(events,indent=2)+"\n")
                page.screenshot(path=folder/(label+"-"+action+".jpg"),quality=87)
            def hit(point):
                assert page.evaluate("p=>document.elementFromPoint(...p)?.tagName",list(point)) == "CANVAS"
                if touch: page.touchscreen.tap(*point)
                else: page.mouse.click(*point)
            def map_targets():
                seen=[]
                for _ in range(45):
                    canvas.press("]")
                    name=pin("map-focus").locator("b").inner_text(timeout=2500)
                    if name in seen: break
                    seen.append(name)
                assert len(seen)>3, seen
                canvas.press("Escape")
                return seen
            expect(gold).to_have_text("2")
            page.wait_for_timeout(1000)
            assert not page.locator(".alder-pins button:visible").count(), page.locator(".alder-pins").inner_text()
            targets=map_targets()
            assert "Work yard" in targets and "Lay low fence" in targets and "Cottage" not in targets, targets
            record("opening",{"availableMapTargets":targets})
            hit(first_sign)
            expect(pin("build-instruction")).to_contain_text("fence line")
            record("physical-sign")
            pin("cancel").click()
            if touch:
                hit((first_sign[0]+13,first_sign[1]))
                expect(pin("build-instruction")).to_contain_text("fence line")
                record("near-sign")
                pin("cancel").tap()
            canvas.press("ArrowRight")
            canvas.press("ArrowRight")
            page.wait_for_timeout(1300)
            record("camera-turned")
            hit(turned_sign)
            expect(pin("build-instruction")).to_contain_text("fence line")
            record("sign-after-orbit")
            ctx.close()

        page = browser.new_page(viewport={"width":1280,"height":720})
        page.goto(url)
        canvas=page.locator("canvas")
        expect(page.locator("[data-gold] b")).to_have_text("2")
        for _ in range(35):
            canvas.press("]")
            if page.locator('[data-pin="map-focus"] b').inner_text()=="Main tent":break
        canvas.press("Enter")
        confirm=page.get_by_role("button",name="Confirm",exact=True)
        expect(confirm).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.locator("[data-gold] b")).to_have_text("0")
        def affordable_targets():
            seen=[]
            for _ in range(45):
                canvas.press("]")
                name=page.locator('[data-pin="map-focus"] b').inner_text()
                if name in seen: break
                seen.append(name)
            canvas.press("Escape")
            return seen
        empty=affordable_targets()
        assert "Rough hall" in empty and not {"Cottage","Work yard","Lay low fence"}.intersection(empty), empty
        events.append({"device":"keyboard","event":"purchased-at-roof","gold":0,"mapTargets":empty})
        canvas.press("Space")
        expect(page.locator("[data-phase]")).to_have_text("Dawn · 1", timeout=95000)
        restored=affordable_targets()
        assert {"Work yard","Lay low fence"}.issubset(restored), restored
        events.append({"device":"keyboard","event":"earned-at-dawn","gold":page.locator("[data-gold] b").inner_text(),"mapTargets":restored})
        (folder/"inputs.json").write_text(json.dumps(events,indent=2)+"\n")
        browser.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    check(args.url,args.output)
