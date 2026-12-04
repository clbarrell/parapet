"""Record an ordinary zoomed-out build for the Nordfels placement comparison."""
from pathlib import Path
import json
import sys
from time import monotonic

from playwright.sync_api import sync_playwright


def record(url, folder):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Choose an empty directory")
    size = {"width": 1280, "height": 720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context(viewport=size, record_video_dir=folder, record_video_size=size)
        page = context.new_page()
        start = monotonic()
        page.goto(url)
        watch = page.locator("[data-watch]")
        watch.click()
        page.get_by_role("heading", name="Dawn after watch 1").wait_for(timeout=210000)
        watch.click()
        canvas = page.locator("canvas")
        for _ in range(6):
            canvas.press("-")
        page.wait_for_timeout(1200)
        actions = {}
        actions["offer"] = monotonic()-start
        page.wait_for_timeout(450)
        page.locator("[data-housing]").click()
        page.mouse.move(786, 338, steps=12)
        actions["preview"] = monotonic()-start
        page.wait_for_timeout(550)
        page.mouse.click(786, 338)
        confirm = page.locator("[data-confirm]")
        assert confirm.is_enabled(), page.locator(".camp-build-note").inner_text()
        page.wait_for_timeout(680)
        confirm.click()
        actions["confirm"] = monotonic()-start
        page.wait_for_timeout(1900)
        actions["standing"] = monotonic()-start
        page.screenshot(path=folder / "built.jpg", quality=90)
        (folder / "timing.json").write_text(json.dumps(actions, indent=2))
        video = Path(page.video.path())
        context.close()
        browser.close()
        video.rename(folder / "placement.webm")


if __name__ == "__main__":
    record(sys.argv[1], Path(sys.argv[2]))
