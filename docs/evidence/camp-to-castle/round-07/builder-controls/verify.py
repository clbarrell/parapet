import asyncio
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.async_api import async_playwright, expect

mode=sys.argv[1] if len(sys.argv)>1 else 'tower'
wide=mode=='shell'
OUT=Path(__file__).parent/mode
OUT.mkdir(exist_ok=True)

async def main():
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel='chrome',headless=True)
        page=await browser.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        now=datetime.now(timezone.utc)
        await page.clock.install(time=now)
        await page.goto('http://127.0.0.1:4357/')
        await page.clock.pause_at(now+timedelta(seconds=8))
        await page.evaluate('''() => {
            window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()),200);
            window.cancelAnimationFrame = id => clearTimeout(id);
        }''')
        await page.clock.run_for(600)
        canvas=page.locator('canvas')
        await expect(canvas).to_be_visible()
        print('WebGL ready',flush=True)
        gold=page.locator('[data-gold]')
        title=page.locator('.camp-title h2')
        watch=page.locator('[data-watch]')
        confirm=page.locator('[data-confirm]')
        cue=page.locator('[data-wall-post]')
        party=page.locator('[data-shelter-villagers]')
        result=page.locator('.camp-copy')

        async def click(el):
            await el.click(force=True)
            await page.clock.run_for(220)

        async def shot(name):
            await page.screenshot(path=OUT/f'{name}.jpg',quality=88)

        async def project(name,raised=False):
            await click(page.locator(f'[data-project="{name}"]'))
            if name not in ('rough','hall'):
                await expect(confirm).to_be_disabled()
                if raised:
                    await click(page.locator('[data-raised-site]'))
                    await expect(page.locator('.camp-build-note')).to_contain_text('Raised shelf chosen')
                    await shot('raised-choice')
                else:
                    await canvas.press('Enter')
            await expect(confirm).to_be_enabled()
            await click(confirm)

        async def run_watch(n,defend=True):
            if n>1:
                await click(watch)
            await click(watch)
            ordered=False
            evacuated=False
            for j in range(160):
                if ('after watch '+str(n)) in await title.inner_text():
                    print(n,await gold.inner_text(),await result.inner_text(),flush=True)
                    return
                if not defend and not evacuated and 'Yard exposed' in await title.inner_text():
                    await expect(party).to_be_visible()
                    await shot('yard-exposed')
                    await click(party)
                    evacuated=True
                if not defend and evacuated and not (OUT/'shelter-in-use.jpg').exists() and 'sheltered in the' in await page.locator('.camp-shelter').inner_text():
                    await shot('shelter-in-use')
                if defend and not ordered and await cue.is_visible() and n>1:
                    await click(cue)
                    ordered=True
                await page.clock.run_for(600)
            raise RuntimeError(await title.inner_text())

        async def bank(): return int((await gold.inner_text()).split()[0])

        await shot('tents-visible-shelf')
        await project('rough')
        await run_watch(1)
        await project('hall')
        await canvas.press('e'); await canvas.press('c')
        await run_watch(2)
        await project('yard')
        await run_watch(3)
        await click(page.locator('[data-perimeter]'))
        plan='meadow' if wide else 'track'
        await click(page.locator(f'[data-plan="{plan}"]'))
        await click(confirm)
        raised=not wide
        if raised:
            await click(page.locator('[data-raise]')); await click(confirm)
        await run_watch(4)
        if not raised:
            await click(page.locator('[data-raise]')); await click(confirm)
        await run_watch(5)
        await click(page.locator('[data-convert]'))
        await click(page.locator('[data-span="track"]')); await click(confirm)
        await project('cottage')
        jobs=[('project','hold',4),('project','mason',3),('refuge',mode,5),('project','stores',5),('refuge','ready',3),
              ('stone','gate',4),*[('stone',span,3) for span in ('west','track','meadow','back')]]
        for n in range(6,18):
            await run_watch(n)
            for button in await page.locator('[data-repair]:visible').all():
                if await button.is_enabled():
                    await click(button)
            while jobs and await bank()>=jobs[0][2]:
                kind,key,price=jobs.pop(0)
                before=await bank()
                if kind=='project':
                    await project(key,raised=key=='hold' and wide)
                elif kind=='refuge':
                    if key=='tower':
                        await click(page.locator('[data-refuge-work="shell"]'))
                        await expect(confirm).to_be_disabled()
                        await expect(page.locator('.camp-build-note')).to_contain_text('raised shelf')
                        await click(page.locator('[data-cancel]'))
                        assert await bank()==before
                        await shot('lower-site-control')
                    await click(page.locator(f'[data-refuge-work="{key}"]'))
                    await expect(confirm).to_be_enabled()
                    await shot('refuge-preview-'+key)
                    await click(confirm)
                else:
                    await click(page.locator(f'[data-stone-{"gate" if key=="gate" else "wall"}]'))
                    if key!='gate':
                        await click(page.locator(f'[data-span="{key}"]'))
                    await click(confirm)
                assert await bank()==before-price, (key,before,await bank())
                print('Paid',key,'at dawn',n,'balance',await bank(),flush=True)
                if not jobs: await shot('developed-castle')
        assert not jobs,jobs
        await expect(page.locator('.camp-heading h1')).to_have_text('Developed Castle')
        if not wide:
            await canvas.press('r')
            await page.clock.run_for(500)
            await click(page.locator('[data-gate-leaves]'))
            await run_watch(18,defend=False)
            await expect(result).to_contain_text('Nell, Bram, Rowan sheltered')
            await expect(result).to_contain_text('protected reserve put one sack back')
        assert not errors,errors
        print('Chrome WebGL path passed',mode,flush=True)
        await browser.close()

asyncio.run(main())
