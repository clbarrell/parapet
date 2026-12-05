"""Continue the recorded stone settlement, earn its castle, then defend the people."""
import argparse
import json
import re
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright


def play(page, folder, branch):
    check = page.locator("main")
    watch = page.locator("[data-watch]")
    confirm = page.locator("[data-confirm]")
    canvas = page.locator("canvas")
    evacuate = page.locator("[data-shelter-villagers]")
    started = monotonic()
    steps = []

    def gold():
        return int(re.search(r"\d+", page.locator("[data-gold]").inner_text()).group())

    def capture(action):
        steps.append({"action":action,"seconds":round(monotonic()-started,2),"gold":gold(),"screen":check.inner_text()})
        (folder/"choices.json").write_text(json.dumps(steps,indent=2)+"\n")
        page.screenshot(path=folder/(action+".jpg"),quality=87)

    def upcoming():
        return int(re.search(r"watch\s+(\d+)",watch.inner_text(),re.I).group(1))

    def finish(fallback=False):
        n = upcoming()
        watch.click()
        if fallback:
            # Give the order from the live alert. Remain in the same game during the approach.
            evacuate.wait_for(timeout=65000)
            capture("warning-at-gate")
            evacuate.click()
            capture("fallback-order")
            page.wait_for_timeout(2000)
            capture("residents-moving")
            page.get_by_role("heading",name=re.compile(r"yard exposed",re.I)).wait_for(timeout=65000)
            capture("exposed-yard")
        else:
            ordered = False
            for _ in range(550):
                if watch.is_visible():
                    break
                post = page.locator("[data-wall-post]")
                if not ordered and post.is_visible() and post.is_enabled():
                    post.click()
                    ordered = True
                page.wait_for_timeout(200)
        watch.filter(has_text=re.compile(rf"prepare for watch {n+1}\b",re.I)).wait_for(timeout=120000)
        capture(f"settled-{n}")
        if not fallback:
            watch.click()

    def earn(cost):
        while gold()<cost:
            finish()

    def build(id,cost):
        earn(cost)
        page.locator(f'[data-project="{id}"]').click()
        if id=="hold" and branch=="shell":
            page.locator("[data-raised-site]").click()
            expect(check).to_contain_text(re.compile(r"raised shelf chosen", re.I))
        elif confirm.is_disabled():
            canvas.press("Enter")
        before=gold()
        expect(confirm).to_be_enabled()
        capture(id+"-preview")
        page.wait_for_timeout(1200)
        confirm.click()
        assert gold()==before-cost
        capture(id+"-built")
        page.wait_for_timeout(1000)

    def convert(id,cost):
        earn(cost)
        page.locator(f'[data-refuge-work="{id}"]').click()
        expect(confirm).to_be_enabled()
        before=gold()
        capture(id+"-preview")
        page.wait_for_timeout(1200)
        confirm.click()
        assert gold()==before-cost
        capture(id+"-complete")
        page.wait_for_timeout(1200)

    expect(page.locator("h1")).to_have_text("Stone curtain")
    capture("stone-settlement")
    build("hold",4)
    earn(5)
    if branch=="tower":
        before=gold()
        page.locator('[data-refuge-work="shell"]').click()
        expect(confirm).to_be_disabled()
        expect(check).to_contain_text(re.compile(r"raised shelf",re.I))
        capture("shell-rejected")
        page.locator("[data-cancel]").click()
        assert gold()==before
    convert(branch,5)
    expect(page.locator("h1")).to_have_text("Stone curtain")
    build("stores",5)
    convert("ready",3)
    expect(page.locator("h1")).to_have_text("Developed Castle")
    expect(check).to_contain_text("4 of 4 beds occupied")
    capture("developed-castle")

    # This ordinary route bought the Track gate before watch six. Watch 18 is
    # the first large post-milestone encounter targeting that same entrance.
    while upcoming()<18:
        finish()
    assert upcoming()==18
    page.locator("[data-gate-leaves]").click()
    expect(page.locator("[data-gate-leaves]")).to_contain_text("Bar")
    canvas.press("r")
    page.wait_for_timeout(24000)
    capture("open-gate-before-first-light")
    finish(fallback=True)
    screen=check.inner_text()
    assert all(name in screen for name in ("Bram","Nell","Rowan")), screen
    assert "protected reserve put one sack back on the cart" in screen, screen
    expect(page.locator("h1")).to_have_text("Developed Castle")
    capture("refuge-result")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("session",help="Loopback Chrome session prepared by the masonry replay.")
    parser.add_argument("output",type=Path)
    parser.add_argument("--branch",choices=["tower","shell"],required=True)
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=False)
    with sync_playwright() as pw:
        browser=pw.chromium.connect_over_cdp(args.session)
        page=next(p for c in browser.contexts for p in c.pages)
        play(page,args.output,args.branch)
        page.close()
