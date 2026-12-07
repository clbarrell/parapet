"""Play a three-dawn budget through map purchases, watch controls and resident orders."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def run(url, out, route):
    out.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        size = {"width": 1280, "height": 720}
        ctx = browser.new_context(viewport=size)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        actions = []
        canvas = page.locator("canvas")
        gold = page.locator("[data-gold] b").first
        forecast = page.locator("[data-gold] strong")
        beds = page.locator("[data-folk] b").first
        watch = page.locator("[data-watch]")

        def pin(name):
            return page.locator(f'[data-pin="{name}"]')

        def record(event):
            actions.append({"event": event, "seconds": round(page.evaluate("performance.now()") / 1000, 2),
                            "text": page.locator("main").inner_text()})
            (out / "actions.json").write_text(json.dumps(actions, ensure_ascii=False, indent=2) + "\n")
            page.screenshot(path=out / (event + ".jpg"), quality=87)

        def pay(price, event):
            before = int(gold.inner_text())
            pin("confirm").click()
            expect(gold).to_have_text(str(before - price))
            record(event)

        def cottage(second=False):
            if second or route == "yard":
                # Other buildings can move the suggested stake away from the original site.
                name = "Second cottage" if second else "Cottage"
                for _ in range(65):
                    canvas.press("]")
                    target = pin("map-focus").locator("b").inner_text()
                    if target == name:
                        canvas.press("Enter")
                        if pin("quote").is_visible():
                            break
                else:
                    raise AssertionError(f"No {name} offered")
            else:
                page.mouse.click(558, 239)
            expect(pin("quote")).to_contain_text("ottage")
            pay(4, "second-cottage" if second else "first-cottage")

        def yard():
            page.mouse.click(484, 139)
            expect(pin("quote")).to_contain_text("Work yard")
            pay(2, "yard")

        def fence():
            page.mouse.click(712, 545)
            for _ in range(8):
                canvas.press("]")
                if "Wide meadow yard" in pin("build-instruction").inner_text():
                    break
            canvas.press("Enter")
            expect(pin("quote")).to_contain_text("Wide meadow yard")
            pay(2, "wide-fence")

        def select(person):
            for _ in range(8):
                canvas.press("e")
                if person in pin("resident").inner_text():
                    return
            raise AssertionError(f"Could not select {person}")

        def dawn(n, payment):
            before = int(gold.inner_text())
            watch.click()
            expect(page.locator("[data-phase]")).to_have_text(f"Dawn · {n}", timeout=120000)
            expect(gold).to_have_text(str(before + payment))
            record(f"dawn-{n}")
            page.locator("[data-gold]").click()
            record(f"account-{n}")
            page.locator("[data-gold]").click()
            watch.click()
            expect(page.locator("[data-phase]")).to_have_text(f"Watch {n + 1}")

        try:
            page.goto(url)
            expect(gold).to_have_text("4")
            expect(beds).to_have_text("3/3")
            record("opening")
            if route == "housing":
                cottage()
                expect(beds).to_have_text("3/4")
                dawn(1, 2)
                expect(beds).to_have_text("4/4")
                select("Rowan")
                expect(forecast).to_have_text("+3")
                record("rowan-working")
                canvas.press("c")
                expect(forecast).to_have_text("+2")
                record("rowan-on-guard")
                canvas.press("h")
                expect(forecast).to_have_text("+3")
                record("rowan-back-at-work")
                canvas.press("Escape")
                yard()
                dawn(2, 4)
                cottage(second=True)
                expect(beds).to_have_text("4/5")
                dawn(3, 4)
                expect(beds).to_have_text("5/5")
                select("Tess")
                record("second-household")
            else:
                yard()
                fence()
                dawn(1, 3)
                dawn(2, 3)
                cottage()
                expect(beds).to_have_text("3/4")
                dawn(3, 3)
                expect(beds).to_have_text("4/4")
                select("Rowan")
                record("first-household")
            assert not errors, errors
        finally:
            if page.locator("main").count():
                record("final-view")
            ctx.close()
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("out", type=Path)
    parser.add_argument("route", choices=("housing", "yard"))
    args = parser.parse_args()
    run(args.url, args.out, args.route)
