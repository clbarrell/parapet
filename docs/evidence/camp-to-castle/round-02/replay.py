"""Play the ordinary opening through a defended timber gate. Use an empty output directory."""
import json
import sys
from pathlib import Path
from time import monotonic
from playwright.sync_api import expect, sync_playwright


def record(url, folder):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Use an empty output directory")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        size = {"width": 1280, "height": 720}
        ctx = browser.new_context(viewport=size, record_video_size=size, record_video_dir=folder)
        page = ctx.new_page()
        events = []
        start = monotonic()
        page.goto(url)
        canvas = page.locator("canvas")
        watch = page.locator("[data-watch]")
        confirm = page.locator("[data-confirm]")
        gold = page.locator("[data-gold]")
        beds = page.locator("[data-capacity]")
        stock = page.locator(".camp-stock")

        def observe(name, action):
            page.screenshot(path=folder / (name+".jpg"), quality=87)
            events.append({"frame":name, "seconds":round(monotonic()-start,2), "action":action,
                           "url":page.url, "ui":page.locator("main").inner_text()})
            (folder / "session.json").write_text(json.dumps(events,indent=2)+"\n")
            print(name, flush=True)

        def dawn(n):
            page.get_by_role("heading",name=f"Dawn after watch {n}",exact=True).wait_for(timeout=200000)
            assert page.url == url
            observe(f"dawn-{n}", f"Resolve watch {n} and read the account.")

        def prepare():
            watch.click()
            page.wait_for_timeout(950)

        def buy(project, cost):
            previous = int(gold.inner_text().split()[0])
            page.locator(f'[data-project="{project}"]').click()
            canvas.press("Enter")
            expect(confirm).to_be_enabled()
            if project == "hall":
                observe("hall-footprint","Inspect the proposed hall and alternative sites.")
            confirm.click()
            expect(gold).to_have_text(f"{previous-cost} gold")
            observe("built-"+project,f"Build the {project} at the chosen site.")

        canvas.wait_for()
        observe("opening","Open a fresh campaign on fixed Alder Bend.")
        canvas.press("e")
        for _ in range(4):
            canvas.press("a")
        page.wait_for_timeout(2000)
        watch.click()
        dawn(1)
        expect(stock).to_contain_text("2 sacks")
        expect(gold).to_have_text("4 gold")
        prepare()
        buy("cottage",4)
        expect(beds).to_contain_text("3 of 4")
        canvas.press("c")
        watch.click()
        dawn(2)
        expect(beds).to_contain_text("4 of 4")
        prepare()
        buy("hall",2)
        watch.click()
        page.wait_for_timeout(5500)
        for _ in range(5):
            canvas.press("e")
            if "Nell" in page.locator(".camp-status").inner_text():
                break
        observe("shelter","Select Nell during the third watch to check where she sheltered.")
        dawn(3)
        prepare()
        buy("yard",2)
        watch.click()
        dawn(4)
        prepare()
        watch.click()
        dawn(5)
        prepare()
        expect(gold).to_have_text("4 gold")
        page.locator("[data-perimeter]").click()
        page.locator('[data-plan="track"]').click()
        observe("yard-preview","Choose the narrower connected timber enclosure.")
        confirm.click()
        expect(gold).to_have_text("1 gold")
        for _ in range(5):
            if "Maud" in page.locator(".camp-status").inner_text():
                break
            canvas.press("e")
        canvas.press("h")
        page.wait_for_timeout(2100)
        for _ in range(4):
            canvas.press("a")
        page.wait_for_timeout(1800)
        observe("timber-fort","Keep Maud inside, away from the meadow approach.")
        watch.click()
        dawn(6)
        expect(gold).to_have_text("3 gold")
        repair = page.locator("[data-repair]:visible").first
        expect(repair).to_be_visible()
        name = repair.inner_text()
        repair.click()
        expect(gold).to_have_text("2 gold")
        observe("paid-repair",f"Pay the quoted cost: {name}.")
        prepare()
        page.locator("[data-convert]").click()
        page.locator('[data-span="meadow"]').click()
        observe("selected-span","Choose the meadow span for in-place conversion.")
        confirm.click()
        expect(gold).to_have_text("1 gold")
        page.locator("[data-gate-post]").click()
        page.wait_for_timeout(6500)
        observe("staffed-gate","Post Maud on the converted timber gate.")
        watch.click()
        page.wait_for_timeout(4500)
        observe("gate-watch","Follow Maud's watch from the gate.")
        dawn(7)
        expect(gold).to_have_text("3 gold")
        expect(beds).to_contain_text("4 of 4")
        video=Path(page.video.path())
        ctx.close()
        browser.close()
        video.rename(folder/"timber-yard.webm")


if __name__=="__main__":
    record(sys.argv[1],Path(sys.argv[2]))
