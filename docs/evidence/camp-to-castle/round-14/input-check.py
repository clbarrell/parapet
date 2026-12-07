"""Check a manual grain order in the original camp and the mobile treasury."""
import argparse
from pathlib import Path
from playwright.sync_api import expect,sync_playwright

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("url")
p.add_argument("out",type=Path)
a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=False)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True)
    desktop=browser.new_page(viewport={"width":1280,"height":720},reduced_motion="reduce")
    desktop.goto(a.url)
    desktop.locator("[data-watch]").click()
    cue=desktop.locator("[data-pin=threat]")
    expect(cue).to_contain_text("Guard grain with Maud",timeout=18000)
    desktop.screenshot(path=a.out/"unfenced-order.jpg",quality=90)
    desktop.mouse.click(602,403)
    expect(desktop.locator("[data-pin=resident]")).to_contain_text("Maud")
    desktop.mouse.click(784,342,button="right")
    expect(desktop.locator(".alder-notice")).to_contain_text("Maud ordered to guard the grain")
    desktop.mouse.click(1250,655)
    expect(desktop.locator("[data-pin=resident]")).to_have_count(0)
    assert cue.evaluate("e=>e.tagName")=="DIV"
    desktop.close()
    phone=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=1)
    phone.goto(a.url)
    account=phone.locator("[data-receipt]")
    phone.locator("[data-gold]").tap()
    expect(account).to_contain_text("Build prices")
    box=account.bounding_box()
    assert box and 0<=box["x"] and box["x"]+box["width"]<=390 and box["y"]<100
    assert account.evaluate("e=>e.scrollWidth<=e.clientWidth")
    phone.screenshot(path=a.out/"phone-treasury.jpg",quality=90)
    phone.locator("[data-gold]").tap()
    assert not account.is_visible()
    browser.close()
