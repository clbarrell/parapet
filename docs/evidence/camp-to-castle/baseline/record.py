"""Record the PR #13 regression baseline through the normal UI.

Serve commit f0f0c42 on port 4313. Run with Python and Playwright on macOS.
Pass an empty output directory and optionally "miss" or "placement".
"""
from pathlib import Path
import json
import sys
from time import monotonic

from playwright.sync_api import sync_playwright


def record(folder, route="hold"):
    if route not in ("hold", "miss", "placement"):
        raise ValueError("Unknown route")
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Choose an empty output directory")
    size = {"width": 1280, "height": 720}
    observations = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context(viewport=size, record_video_dir=folder,
                                      record_video_size=size)
        page = context.new_page()
        start = monotonic()
        page.goto("http://127.0.0.1:4313/" + ("?camp=study" if route == "placement" else ""))
        page.locator("canvas").wait_for()

        def observe(name):
            page.screenshot(path=folder / (name + ".jpg"), quality=90)
            observations.append({"view": name, "seconds": round(monotonic() - start, 2),
                                 "url": page.url, "ui": page.locator("main").inner_text()})
            (folder / "session.json").write_text(json.dumps(observations, indent=2))
            print(name, flush=True)

        if route == "placement":
            choice = page.get_by_role("button", name="Cottage")
            choice.hover()
            page.wait_for_timeout(1800)
            observe("01-cottage-offer")
            choice.click()
            page.wait_for_timeout(2200)
            observe("02-cottage-built")
            video = Path(page.video.path())
            context.close()
            browser.close()
            video.rename(folder / "study-placement.webm")
            return

        page.wait_for_timeout(1200)
        observe("01-opening")
        if route == "miss":
            canvas = page.locator("canvas")
            canvas.press("e")
            for _ in range(4):
                canvas.press("a")
            page.wait_for_timeout(2800)
        page.get_by_role("button", name="Begin watch", exact=True).click()
        page.wait_for_timeout(2600)
        observe("02-first-watch")
        prepare = page.get_by_role("button", name="Prepare for night two")
        prepare.wait_for(timeout=240000)
        observe("03-first-dawn")
        prepare.click()
        if route == "hold":
            page.locator("canvas").press("e")
        page.get_by_role("button", name="Post beside cart").focus()
        page.keyboard.press("Enter")
        page.wait_for_timeout(2600)
        observe("04-meadow-preparation")
        page.get_by_role("button", name="Begin second watch").click()
        page.wait_for_timeout(2400)
        observe("05-second-watch")
        advance = page.get_by_role("button", name="Continue to First defence")
        advance.wait_for(timeout=240000)
        observe("06-second-dawn")
        advance.click()
        page.wait_for_url("**/?defence")
        page.locator(".stores").get_by_text("Gold", exact=True).wait_for()
        page.wait_for_timeout(1500)
        observe("07-first-defence")
        video = Path(page.video.path())
        context.close()
        browser.close()
        video.rename(folder / "two-watches.webm")


if __name__ == "__main__":
    record(Path(sys.argv[1]), *sys.argv[2:])
