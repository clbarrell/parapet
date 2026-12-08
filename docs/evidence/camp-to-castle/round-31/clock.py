"""Read the ordinary HUD before, during and after its first timed night."""
import argparse
from datetime import datetime, timedelta, timezone
from io import BytesIO
import json
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright


def capture(url, output):
    output.mkdir(parents=True, exist_ok=False)
    stages, frames = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width':1100, 'height':650}, reduced_motion='no-preference')
        origin = datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(url)
        page.clock.pause_at(origin + timedelta(seconds=8))
        page.evaluate('''() => {
            window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100);
            window.cancelAnimationFrame = clearTimeout;
        }''')
        page.wait_for_load_state('networkidle')
        meter = page.locator('[role="meter"][aria-label="Night to dawn"]')
        stage = page.locator('[data-night-stage]')
        phase = page.locator('[data-phase]')

        def read(name, timed):
            assert meter.is_visible() == timed, name
            stages.append({'moment':name, 'phase':phase.inner_text(), 'clockVisible':timed,
                           'nightStage':stage.inner_text() if stage.is_visible() else None,
                           'progress':int(meter.get_attribute('aria-valuenow')) if timed else None})
            with Image.open(BytesIO(page.screenshot(type='jpeg',quality=83))) as shot:
                frames.append(shot.convert('RGB'))

        page.clock.run_for(1500)
        read('Daytime preparations', False)
        page.locator('[data-watch]').click()
        for expected, timed in [('Nightfall',True),('Midwatch',True),('Near dawn',True),('First light',False)]:
            for _ in range(260):
                page.clock.run_for(200)
                if stage.is_visible() and stage.inner_text()==expected:
                    break
            expect(stage).to_have_text(expected)
            read(expected,timed)
        page.clock.run_for(8000)
        expect(stage).to_be_hidden()
        read('Settled daylight',False)
        report = {'entry':page.locator('script[type="module"][src]').first.get_attribute('src'), 'stages':stages}
        (output/'stages.json').write_text(json.dumps(report,indent=2)+'\n')
        frames[0].save(output/'night-to-dawn.webp',save_all=True,append_images=frames[1:],
                       duration=[1450,1450,1450,1450,1650,1450],loop=0,quality=79,method=4)
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    capture(args.url,args.output)
