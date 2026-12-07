"""Record matched ordinary play starting with a paid yard and the Track rails."""
import argparse
import json
import re
from pathlib import Path
from time import monotonic
from playwright.sync_api import expect, sync_playwright


def run(url, out):
    out.mkdir(parents=True, exist_ok=False)
    size = {"width": 1280, "height": 720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport=size, record_video_dir=out, record_video_size=size)
        page = ctx.new_page()
        canvas = page.locator("canvas")
        watch = page.locator("[data-watch]")
        phase = page.locator("[data-phase]")
        gold = page.locator("[data-gold] b").first
        start = monotonic()
        log = []
        def pin(key):
            return page.locator(f'[data-pin="{key}"]')
        def take(label):
            text = page.locator("main").inner_text()
            log.append({"event": label, "seconds": round(monotonic()-start, 2), "text": text})
            (out / "actions.json").write_text(json.dumps(log, indent=2, ensure_ascii=False)+"\n")
            page.screenshot(path=out / (label+".jpg"), quality=92)
        def inspect(name):
            for _ in range(80):
                canvas.press("]")
                if pin("map-focus").locator("b").inner_text() == name:
                    canvas.press("Enter")
                    return
            raise AssertionError(name)
        def buy(name, cost):
            expect(pin("quote")).to_contain_text(name)
            before = int(gold.inner_text())
            pin("confirm").click()
            expect(gold).to_have_text(str(before-cost))
        def settle(n):
            expect(phase).to_have_text(re.compile(rf"Dawn\s*·\s*{n}$"), timeout=150000)
        def begin(n):
            if re.match(r"Prepare", watch.inner_text(), re.I):
                watch.click()
            watch.click()
            expect(phase).to_have_text(re.compile(rf"(On watch|Night watch|Day watch) {n}", re.I))
        try:
            page.goto(url)
            expect(gold).to_have_text("4")
            page.mouse.click(484, 139)
            buy("Work yard",2)
            page.mouse.click(712,545)
            page.mouse.click(615,545)
            buy("Track yard",1)
            take("before-watch")
            begin(1)
            take("night-start")
            page.wait_for_timeout(2700)
            take("first-order")
            # Make the same manual grain post in both builds.
            canvas.press("e")
            canvas.press("c")
            take("guarding")
            settle(1)
            take("daybreak")
            page.locator("[data-gold]").click()
            take("treasury")
            page.locator("[data-gold]").click()
            canvas.press("Escape")
            inspect("Main tent")
            buy("Rough hall",2)
            inspect("Rough hall")
            buy("Timber hall",2)
            begin(2)
            settle(2)
            canvas.press("Escape")
            inspect("Work yard")
            take("open-job")
            inspect("Track span")
            take("fence-action")
            pin("raise").click()
            take("fence-price")
            buy("Bank and palisade",2)
            take("palisade")
            inspect("Track span")
            pin("span-gate").click()
            for _ in range(8):
                canvas.press("]")
                if pin("build-instruction").locator("b").inner_text().startswith("Track span"):
                    break
            else:
                raise AssertionError("Track gate site")
            canvas.press("Enter")
            buy("Timber gate",1)
            inspect("Timber gate")
            pin("toggle-gate").click()
            for _ in range(6):
                canvas.press("e")
                if pin("resident").locator("b").inner_text()=="Maud":
                    break
            canvas.press("g")
            page.wait_for_timeout(18000)
            take("post-after-walk")
            canvas.press("e")
            canvas.press("q")
            expect(pin("resident")).to_contain_text(re.compile("Holding|On guard"),timeout=10000)
            take("held-before-watch")
            begin(3)
            pin("threat").wait_for(timeout=90000)
            take("held-span")
            settle(3)
            take("held-result")
        except Exception:
            take("interrupted")
            raise
        finally:
            video = page.video
            ctx.close()
            Path(video.path()).rename(out / "watch.webm")
            browser.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("out",type=Path)
    args=parser.parse_args()
    run(args.url,args.out)
