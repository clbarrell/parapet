"""Use the visible ordinary-camp controls to start a watch at the standard play zoom."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

def run(url, folder, method, phone):
    folder.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        size = {"width": 390, "height": 844} if phone else {"width": 1280, "height": 720}
        ctx = browser.new_context(viewport=size, is_mobile=phone, has_touch=phone,
                                  record_video_dir=folder, record_video_size=size)
        page = ctx.new_page()
        page.goto(url)
        gold = page.locator("[data-gold] b")
        expect(gold).to_have_text("2")
        button = page.get_by_role("button", name="Begin watch", exact=True)
        mode = page.locator("[data-phase]")
        log = []
        def shot(label):
            log.append({"event":label, "text":page.locator("main").inner_text()})
            (folder/"events.json").write_text(json.dumps(log,indent=2)+"\n")
            page.screenshot(path=folder/(label+".jpg"),quality=88)
        page.wait_for_timeout(900)
        shot("opening")
        if method == "button":
            box = button.bounding_box()
            assert abs(box["x"]+box["width"]/2 - size["width"]/2) < 3
            assert box["y"] > size["height"]*.80
            if phone: assert box["height"]>=44
            if phone: button.tap()
            else: button.click()
        elif method == "hearth":
            page.mouse.move(635,367)
            page.wait_for_timeout(150)
            page.mouse.click(635,367)
        else:
            page.locator("canvas").press("Space")
        expect(button).not_to_be_visible()
        page.wait_for_timeout(1100)
        shot("active")
        if method=="button":
            expect(mode).to_have_text("Dawn · 1",timeout=120000)
            prepare=page.get_by_role("button",name="Prepare watch 2",exact=True)
            expect(prepare).to_be_visible()
            shot("dawn")
            prepare.tap() if phone else prepare.click()
            expect(button).to_be_visible()
            expect(mode).to_have_text("Watch 2")
            shot("ready-again")
            if not phone:
                page.mouse.click(737,249)
                expect(page.locator('[data-pin="quote"]')).to_be_visible()
                expect(button).not_to_be_visible()
                page.keyboard.press("Escape")
                expect(button).to_be_visible()
                page.mouse.click(484,139)
                expect(page.locator('[data-pin="change-site"]')).to_be_visible()
                expect(button).not_to_be_visible()
                shot("placing")
                page.keyboard.press("Escape")
                expect(button).to_be_visible()
        video=page.video
        ctx.close()
        Path(video.path()).rename(folder/"watch.webm")
        browser.close()

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("url")
    p.add_argument("folder",type=Path)
    p.add_argument("--method",choices=("button","hearth","space"),default="button")
    p.add_argument("--phone",action="store_true")
    args=p.parse_args()
    run(args.url,args.folder,args.method,args.phone)
