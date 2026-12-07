"""Film real campaign purchases at 20 frames per game second from the ordinary opening."""
import argparse
from capture_clock import open_camp, step
import json
from pathlib import Path
import subprocess

from playwright.sync_api import expect, sync_playwright


def capture(url, out, ffmpeg, reduced):
    out.mkdir(parents=True, exist_ok=False)
    log = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        try:
            for project in ["yard", "hall", "fence"]:
                folder = out / project
                folder.mkdir()
                page = browser.new_page(viewport={"width": 1280, "height": 720},
                                        reduced_motion="reduce" if reduced else "no-preference")
                open_camp(page, url)
                gold = page.locator("[data-gold] b")
                expect(gold).to_have_text("4")
                initial_position = {"yard": (484, 139), "hall": (733, 252), "fence": (712, 545)}[project]
                price = 1 if project == "fence" else 2
                # Fill the ghost, rotate the yard, and pay with the same visible inputs on both versions.
                for frame in range(90):
                    if frame == 5:
                        page.mouse.click(*initial_position)
                        if project == "fence":
                            page.mouse.click(615, 545)
                    if frame == 12 and project == "yard":
                        page.mouse.move(530, 227)
                    if frame == 25:
                        expect(gold).to_have_text("4")
                        page.locator('[data-pin="confirm"]').click(force=True)
                        expect(gold).to_have_text(str(4-price))
                    step(page, 50)
                    page.screenshot(path=folder / f"frame-{frame:03}.jpg", quality=90)
                log.append({"project": project, "paid_at": 1.25, "gold_after": gold.inner_text(),
                            "hud": page.locator("main").inner_text()})
                page.close()
                subprocess.run([ffmpeg, "-nostdin", "-v", "error", "-framerate", "20", "-i",
                                str(folder / "frame-%03d.jpg"), "-an", "-c:v", "libx264", "-threads", "2",
                                "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                                str(out / f"{project}.mp4")], check=True)
        finally:
            browser.close()
    (out / "actions.json").write_text(json.dumps(log, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("out", type=Path)
    parser.add_argument("ffmpeg")
    parser.add_argument("--reduced", action="store_true")
    args = parser.parse_args()
    capture(args.url, args.out, args.ffmpeg, args.reduced)
