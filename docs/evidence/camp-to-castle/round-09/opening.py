"""Buy the first hall by selecting its roof, then orbit the paid site at play speed."""
import argparse
import json
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright


def record(url, out, phone=False):
    out.mkdir(parents=True, exist_ok=False)
    width, height = (390, 844) if phone else (1280, 720)
    size = {"width": width, "height": height}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport=size, has_touch=phone, is_mobile=phone,
                                  record_video_dir=out, record_video_size=size)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        canvas = page.locator("canvas")
        gold = page.locator("[data-gold] b")
        expect(gold).to_have_text("2")
        start = monotonic()
        steps = []
        def shot(event):
            steps.append({"event": event, "seconds": round(monotonic()-start, 2),
                          "visible": page.locator("main").inner_text()})
            page.screenshot(path=out/(event+".jpg"), quality=88)
        page.wait_for_timeout(1200)
        shot("two-gold")
        roof = (280, 389) if phone else (737, 249)
        assert page.evaluate("([x,y]) => document.elementFromPoint(x,y)?.tagName", list(roof)) == "CANVAS"
        if phone:
            page.touchscreen.tap(*roof)
        else:
            page.mouse.move(*roof)
            page.wait_for_timeout(800)
            page.mouse.click(*roof)
        confirm = page.get_by_role("button", name="Confirm", exact=True)
        expect(confirm).to_be_visible()
        assert "2 gold" in page.locator("main").inner_text().lower()
        shot("inspect-roof")
        page.wait_for_timeout(1100)
        confirm.tap() if phone else confirm.click()
        expect(gold).to_have_text("0")
        shot("zero-gold")
        if not phone:
            canvas.focus()
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(400)
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(500)
            shot("after-orbit")
        assert not errors, errors
        (out/"actions.json").write_text(json.dumps(steps, indent=2)+"\n")
        video = page.video
        ctx.close()
        Path(video.path()).rename(out/"opening.webm")
        browser.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("url")
    args.add_argument("output", type=Path)
    args.add_argument("--phone", action="store_true")
    opts = args.parse_args()
    record(opts.url, opts.output, opts.phone)
