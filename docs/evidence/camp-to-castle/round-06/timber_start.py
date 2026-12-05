"""Play from the tents to a funded timber yard for review of a later project."""
import argparse
import json
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def timber_start(page, folder):
    """Return at watch-seven preparations, leaving every purchase to the live UI."""
    watch = page.locator("[data-watch]")
    canvas = page.locator("canvas")
    confirm = page.locator("[data-confirm]")
    trace = []

    def record(event, photo=False):
        trace.append({"event": event, "visible": page.locator("main").inner_text()})
        (folder / "start.json").write_text(json.dumps(trace, indent=2) + "\n")
        if photo:
            page.screenshot(path=folder / (event+".jpg"), quality=86)

    def buy(project):
        page.locator(f'[data-project="{project}"]').click()
        if not confirm.is_enabled():
            canvas.press("Enter")
        expect(confirm).to_be_enabled()
        confirm.click()
        record("bought-"+project)

    record("camp", True)
    buy("yard")
    canvas.press("e")
    canvas.press("c")
    for number in range(1,7):
        watch.click()
        watch.filter(has_text=re.compile(rf"prepare for watch {number+1}\b", re.I)).wait_for(timeout=150000)
        record(f"dawn-{number}")
        watch.click()
        if number == 1:
            buy("rough")
        elif number == 2:
            buy("hall")
        elif number == 3:
            page.locator("[data-perimeter]").click()
            page.locator('[data-plan="meadow"]').click()
            confirm.click()
            record("meadow-fence")
        elif number == 4:
            page.locator("[data-raise]").click()
            confirm.click()
            record("raised-palisade")
            buy("cottage")
        elif number == 5:
            page.locator("[data-convert]").click()
            page.locator('[data-span="track"]').click()
            confirm.click()
            record("barred-track-gate")
    expect(watch).to_have_text(re.compile(r"begin watch 7", re.I))
    expect(page.locator("main")).to_contain_text("4 of 4 beds occupied")
    record("timber-yard", True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("output", type=Path)
    parser.add_argument("--review-port", type=int, help="Keep this isolated game open for the independent player.")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        flags = [f"--remote-debugging-port={args.review_port}", "--remote-debugging-address=127.0.0.1"] if args.review_port else []
        browser = pw.chromium.launch(channel="chrome", headless=True, args=flags)
        context = browser.new_context(viewport={"width":1440, "height":900})
        page = context.new_page()
        page.goto(args.url)
        timber_start(page, args.output)
        if args.review_port:
            print(f"Player session ready on loopback port {args.review_port}", flush=True)
            page.wait_for_event("close", timeout=0)
        browser.close()
