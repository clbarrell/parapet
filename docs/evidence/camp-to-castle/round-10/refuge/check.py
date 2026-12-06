"""Play Alder Bend through shipped map inputs. The clock only accelerates browser playback."""
import argparse
import asyncio
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.async_api import async_playwright, expect

parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:14871/')
parser.add_argument('--branch',choices=['shell','tower','late','timely'],default='shell')
args=parser.parse_args()
mode=args.branch
wide=mode!='tower'
out=Path(__file__).parent/mode
out.mkdir(exist_ok=True)

async def main():
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel='chrome',headless=True)
        page=await browser.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        now=datetime.now(timezone.utc)
        await page.clock.install(time=now)
        await page.goto(args.url)
        await page.clock.pause_at(now+timedelta(seconds=5))
        await page.evaluate('''() => {
            window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()),200);
            window.cancelAnimationFrame = id => clearTimeout(id);
        }''')
        await page.clock.run_for(600)
        canvas=page.locator('canvas')
        def pin(name): return page.locator(f'[data-pin={name}]')
        await expect(canvas).to_be_visible()
        assert await page.locator('.camp-desk,[data-pin=hearth],[data-pin^=plot-]').count()==0

        async def tick(ms=220): await page.clock.run_for(ms)
        async def press(key): await canvas.press(key); await tick()
        async def tap(name): await pin(name).click(timeout=3500); await tick()
        async def shot(name): await page.screenshot(path=out/f'{name}.jpg',quality=88)
        async def bank(): return int(await page.locator('[data-gold] b').inner_text())

        async def focus(label,doing=False):
            locator=pin('build-instruction' if doing else 'map-focus').locator('b')
            for _ in range(26):
                await press(']')
                if await locator.count() and await locator.text_content()==label:
                    await press('Enter')
                    return
            raise AssertionError(f'Unable to focus {label}; last target: {await locator.all_text_contents()}')

        async def confirm(price):
            before=await bank()
            await expect(pin('confirm')).to_be_visible()
            await tap('confirm')
            assert await bank()==before-price,(before,price,await bank())

        async def project(name,cost,raised=False):
            await focus(name)
            if raised:
                await tap('change-site')
                await focus('Raised shelf',doing=True)
                before=await bank()
                for _ in range(6): await press('[')
                assert not await pin('confirm').count()
                assert await bank()==before
                await shot('raised-blocked-facing')
                for _ in range(5): await press(']')
                await expect(pin('confirm')).to_be_visible()
                await shot('raised-turned-preview')
            elif await pin('build-instruction').count():
                await press('Enter')
            await confirm(cost)

        async def advance(n,order='send'):
            if n>1: await press('Space')
            await press('Space')
            sent=False
            saved_outside=False
            saved_inside=False
            countdown=[]
            for _ in range(180):
                if await page.locator('[data-dawn]').is_visible():
                    print('Dawn',n,await bank(),await page.locator('[data-dawn]').inner_text(),flush=True)
                    if order=='evacuate': assert saved_inside, 'did not show everyone sheltered'
                    if order=='late':
                        assert any('Too late' in cue for cue in countdown),countdown
                        assert 'damaged' in await page.locator('[data-dawn]').inner_text()
                    if countdown: (out/f'watch-{n}-cue.json').write_text(json.dumps(countdown,indent=2))
                    return
                cue=pin('threat')
                if await cue.is_visible():
                    value=await cue.inner_text()
                    if not countdown or countdown[-1]!=value: countdown.append(value)
                    assert not re.search(r'\d+s',await pin('resident').inner_text()) if await pin('resident').is_visible() else True
                    assert not re.search(r'\d+s',await pin('destination').inner_text()) if await pin('destination').is_visible() else True
                    if order=='send' and not sent and 'Send Maud' in value:
                        if n==8: await shot('first-light-cue')
                        if n==9: await shot('watch-nine-cue')
                        await tap('threat'); sent=True
                        if n==8: await shot('first-light-after-order')
                    if n==8 and sent and 'Spotted en route' in value and not (out/'first-sight-en-route.jpg').exists():
                        await shot('first-sight-en-route')
                    if order=='late' and 'Too late' in value and not sent:
                        await shot('late-cue')
                        await press('f')
                        sent=True
                    if order=='evacuate' and 'Yard exposed' in value and not saved_outside:
                        await shot('exposed-yard')
                        await tap('shelter-all')
                        await shot('residents-outside')
                        saved_outside=True
                if saved_outside and not saved_inside and await pin('shelter-all').is_visible() and '4/4' in await pin('shelter-all').inner_text():
                    await shot('shelter-in-use')
                    saved_inside=True
                await tick(600)
            raise RuntimeError(await page.locator('main').inner_text())

        await shot('opening')
        # Actual roof mesh. Cancel proves no charge.
        await page.mouse.click(765,240); await tick()
        await expect(pin('quote')).to_contain_text('Rough hall · 2 gold')
        await shot('tent-preview')
        await press('Escape')
        assert await bank()==2
        if mode in ('late','timely'):
            # The original wide-yard boundary case: Maud crosses from the meadow wall to a new Track gate.
            await project('Work yard',2)
            await press('e');await press('c')
            await advance(1)
            await focus('Lay low fence');await focus('Wide meadow yard · 2 gold',doing=True);await confirm(2)
            await advance(2)
            await focus('Track span');await tap('raise');await confirm(2)
            # Actual deck at the right side of the ordinary 1280x720 view.
            await page.mouse.click(855,537,button='right'); await tick(1000)
            await advance(3,order='idle')
            for _ in range(2): await press('Escape')
            await focus('Track span');await tap('span-gate');await focus('Track span',doing=True);await confirm(1)
            await advance(4,'late' if mode=='late' else 'send')
            if mode=='timely':
                await expect(page.locator('[data-dawn]')).to_contain_text('Grain safe')
                assert 'Spotted en route' in (out/'watch-4-cue.json').read_text()
            print('Matched test passed:',mode,flush=True)
            return
        await project('Main tent',2)
        await advance(1)
        await project('Rough hall',2)
        await press('e'); await press('c')
        await advance(2)
        await project('Work yard',2)
        await press('e')
        await focus('Work yard'); await tap('work-yard')
        await expect(pin('object-name')).to_contain_text('working')
        await shot('nell-at-work')
        await advance(3)
        await focus('Work yard')
        await expect(pin('object-name')).to_contain_text('Nell earned +1 gold')
        await shot('nell-dawn-income')
        await press('Escape')
        await focus('Lay low fence')
        await focus('Wide meadow yard · 2 gold' if wide else 'Track yard · 1 gold',doing=True)
        await confirm(2 if wide else 1)
        if not wide: await focus('Track span'); await tap('raise'); await confirm(2)
        await advance(4)
        if wide: await focus('Track span'); await tap('raise'); await confirm(2)
        await advance(5)
        await focus('Track span'); await tap('span-gate'); await focus('Track span',doing=True)
        await shot('selected-gate-span')
        await confirm(1)
        await project('Cottage',4)
        jobs=[('project','Timber strongpoint',4),('project','Mason’s yard',3),('refuge','shell' if wide else 'tower',5),
              ('project','Stores',5),('refuge','fit',3),('stone','gate',4),
              *[('stone',span,3) for span in ('River span','Track span','Meadow span','Back span')]]
        for n in range(6,18):
            await advance(n)
            while jobs and await bank()>=jobs[0][2]:
                kind,key,cost=jobs.pop(0)
                if kind=='project':
                    await project(key,cost,raised=wide and key=='Timber strongpoint')
                    if key=='Timber strongpoint': await shot('timber-strongpoint')
                elif kind=='refuge':
                    await focus(('Shell keep' if wide else 'Great tower') if key=='fit' else 'Timber strongpoint')
                    if key=='tower':
                        await tap('refuge-shell')
                        await expect(pin('quote')).to_contain_text('raised shelf')
                        await shot('invalid-shell')
                        await press('Escape')
                        await focus('Timber strongpoint')
                    await tap('refuge-'+key)
                    await shot('preview-'+key)
                    await confirm(cost)
                    await shot('committed-'+key)
                    if key=='shell':
                        for _ in range(2): await press('Escape')
                        await press('e')
                        await press('r')
                        await expect(pin('resident')).to_contain_text('Inside shelter')
                        await shot('rotated-refuge-in-use')
                        assert not errors,errors
                        print('Ordinary campaign kept a turned shelf stair through purchase, conversion, and shelter.',flush=True)
                        return
                else:
                    await focus('Timber gate' if key=='gate' else 'Stone gatehouse' if key=='Track span' else key)
                    if await pin('repair-span').count():
                        await tap('repair-span');await confirm(1)
                        if await bank()<cost:
                            jobs.insert(0,(kind,key,cost))
                            break
                        await focus('Timber gate' if key=='gate' else 'Stone gatehouse' if key=='Track span' else key)
                    await tap('stonegate' if key=='gate' else 'stonewall')
                    if key=='gate': await shot('gatehouse-preview')
                    await confirm(cost)
                    if key=='gate': await shot('gatehouse-committed')
                print('Paid',key,'at',n,'balance',await bank(),flush=True)
            if not jobs and not (out/'developed-castle.jpg').exists(): await shot('developed-castle')
        assert not jobs,jobs
        await expect(page.locator('[data-stage]')).to_have_text('Developed Castle')
        await shot('keep-dawn')
        await page.mouse.move(1040,650)
        await page.mouse.down()
        await page.mouse.move(1040,578,steps=7)
        await page.mouse.up()
        await tick(1000)
        await shot('keep-oblique')
        # Put Maud inside before the attack to expose the yard without an accidental drive-off.
        for _ in range(3): await press('Escape')
        await press('e');await press('r');await tick(700);await press('Escape')
        await focus('Stone gatehouse');await tap('toggle-gate')
        await advance(18,'evacuate')
        await page.locator('[data-gold]').click()
        await expect(page.locator('[data-receipt]')).to_contain_text('Protected reserve restored 1 sack')
        await shot('dawn-receipt')
        assert not errors,errors
        print('Chrome WebGL playable:',mode,flush=True)
        await browser.close()
asyncio.run(main())
