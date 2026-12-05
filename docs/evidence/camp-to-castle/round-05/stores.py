"""Check that paid Stores recover grain across an ordinary unguarded watch."""
import json
import re
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

url, output = sys.argv[1:]
folder = Path(output)
folder.mkdir(parents=True, exist_ok=False)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width":1280,"height":720})
    page.goto(url)
    canvas = page.locator("canvas")
    confirm = page.locator("[data-confirm]")
    watch = page.locator("[data-watch]")
    trace = []
    def snapshot(event):
        trace.append({"event":event,"screen":page.locator("main").inner_text()})
        page.screenshot(path=folder/(event+".jpg"),quality=87)
        (folder/"session.json").write_text(json.dumps(trace,indent=2)+"\n")

    def buy(id):
        page.locator(f'[data-project="{id}"]').click()
        if not confirm.is_enabled():
            canvas.press("Enter")
        expect(confirm).to_be_enabled()
        confirm.click()

    buy("rough")
    canvas.press("e")
    canvas.press("c")
    for n in range(1,7):
        watch.click()
        watch.filter(has_text=re.compile(rf'prepare for watch {n+1}\b',re.I)).wait_for(timeout=150000)
        if n>=4:
            snapshot(f"settled-{n}")
        if n==6:
            break
        watch.click()
        if n==1:
            buy("hall")
        elif n==2:
            buy("yard")
        elif n==4:
            buy("stores")
            snapshot("built-stores")
        elif n==5:
            canvas.press("h")
            page.wait_for_timeout(2900)
            for _ in range(4):
                canvas.press("a")
            page.wait_for_timeout(2000)
            snapshot("left-cart-unguarded")
    assert "Stores put one reserve sack back on the cart" in trace[-1]["screen"]
    assert "3 sacks" in trace[-1]["screen"] and "1/2 reserve sacks" in trace[-1]["screen"]
    browser.close()
