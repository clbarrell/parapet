"""Repeat the same ordinary three watches with the meadow gate open and barred."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def compare(url, folder):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Use an empty output directory")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome", headless=True)
        for leaves in ("barred", "open"):
            ctx=browser.new_context(viewport={"width":1280,"height":720})
            page=ctx.new_page()
            page.goto(url)
            canvas=page.locator("canvas")
            watch=page.locator("[data-watch]")
            confirm=page.locator("[data-confirm]")
            page.locator('[data-project="yard"]').click()
            canvas.press("Enter")
            confirm.click()
            canvas.press("e")
            canvas.press("c")
            ledger=[]
            for n in (1,2):
                watch.click()
                page.get_by_role("heading",name=f"Dawn after watch {n}",exact=True).wait_for(timeout=160000)
                ledger.append(page.locator("main").inner_text())
                watch.click()
            assert page.locator("[data-gold]").inner_text()=="4 gold"
            assert page.locator(".camp-stock").inner_text()=="3 sacks"
            page.locator("[data-perimeter]").click()
            page.locator('[data-plan="track"]').click()
            confirm.click()
            page.locator("[data-convert]").click()
            page.locator('[data-span="meadow"]').click()
            confirm.click()
            canvas.press("h")
            page.wait_for_timeout(2500)
            for _ in range(4):
                canvas.press("a")
            page.wait_for_timeout(1800)
            if leaves=="open":
                page.locator("[data-gate-leaves]").click()
            ledger.append(page.locator("main").inner_text())
            page.screenshot(path=folder/(leaves+"-dusk.jpg"),quality=87)
            watch.click()
            page.get_by_role("heading",name="Dawn after watch 3",exact=True).wait_for(timeout=160000)
            ledger.append(page.locator("main").inner_text())
            page.screenshot(path=folder/(leaves+"-dawn.jpg"),quality=87)
            (folder/(leaves+".json")).write_text(json.dumps(ledger,indent=2)+"\n")
            assert page.locator(".camp-stock").inner_text()==("3 sacks" if leaves=="barred" else "2 sacks")
            assert page.locator("[data-repair]:visible").count()==(1 if leaves=="barred" else 0)
            ctx.close()
        browser.close()


if __name__=="__main__":
    compare(sys.argv[1],Path(sys.argv[2]))
