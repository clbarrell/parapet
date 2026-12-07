from datetime import datetime,timedelta,timezone
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1]
OUT = Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    t=datetime.now(timezone.utc)
    page.clock.install(time=t)
    page.goto(URL)
    page.clock.pause_at(t+timedelta(seconds=5))
    page.evaluate('''() => {
        window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()),200);
        window.cancelAnimationFrame = id => clearTimeout(id);
    }''')
    page.clock.run_for(550)
    button=page.locator('[data-watch]')
    phase=page.locator('[data-phase]')
    canvas=page.locator('canvas')
    assert button.inner_text()=='Begin watch'
    assert button.bounding_box()['height']>=44
    assert 'Use the hearth to begin' not in page.locator('main').inner_text()
    page.screenshot(path=OUT/'desktop-ready.png')
    canvas.press('e')
    keys=page.locator('.alder-keys').bounding_box()
    assert keys['y']+keys['height']<button.bounding_box()['y']
    canvas.press('Escape')
    page.mouse.click(765,240)
    expect(page.locator('[data-pin=quote]')).to_be_visible()
    expect(button).to_be_hidden()
    canvas.press('Escape')
    expect(button).to_be_visible()

    def settle(n):
        for _ in range(100):
            if phase.inner_text()==f'Dawn · {n}': return
            page.clock.run_for(550)
        raise AssertionError(phase.inner_text())

    button.press('Enter')
    expect(button).to_be_hidden()
    assert canvas.evaluate('(node) => node === document.activeElement')
    settle(1)
    expect(button).to_have_text('Prepare watch 2')
    page.screenshot(path=OUT/'desktop-dawn.png')
    button.press('Enter')
    expect(button).to_have_text('Begin watch')
    expect(phase).to_have_text('Watch 2')
    assert button.evaluate('(node) => node === document.activeElement')
    # The physical hearth shares the transition.
    page.mouse.click(632,378)
    expect(button).to_be_hidden()
    settle(2)
    for n in range(3,8):
        expect(button).to_have_text(f'Prepare watch {n}')
        button.click()
        expect(button).to_have_text('Begin watch')
        canvas.press('Space')
        expect(button).to_be_hidden()
        settle(n)
    expect(button).to_have_text('Prepare watch 8')
    button.click()
    expect(phase).to_have_text('First light · 8')
    expect(button).to_have_text('Begin at first light')
    page.screenshot(path=OUT/'desktop-first-light.png')
    button.click()
    expect(button).to_be_hidden()
    assert not errors,errors
    page.close()

    phone=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
    phone.goto(URL)
    watch=phone.get_by_role('button',name='Begin watch')
    expect(watch).to_be_visible()
    phone.wait_for_timeout(800)
    box=watch.bounding_box()
    assert box['height']>=44 and abs(box['x']+box['width']/2-195)<1
    phone.screenshot(path=OUT/'phone-ready.png')
    phone.touchscreen.tap(179,327)
    expect(phone.locator('.alder-facing [data-pin=quote]')).to_contain_text('Work yard')
    expect(watch).to_be_hidden()
    phone.screenshot(path=OUT/'phone-facing.png')
    phone.get_by_role('button',name='Cancel').tap()
    expect(watch).to_be_visible()
    watch.tap()
    expect(watch).to_be_hidden()
    print('Desktop and touch passed. Focus, quote guards, physical hearth, Space, dawn, and first-light labels verified.')
    browser.close()
