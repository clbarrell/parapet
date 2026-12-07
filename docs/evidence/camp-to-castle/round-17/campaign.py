"""Play the campaign through its visible HUD and map targets in isolated Chrome."""
import argparse
import json
import re
from pathlib import Path
from datetime import datetime,timedelta,timezone
from time import monotonic
from playwright.sync_api import sync_playwright, expect


def run(url, folder, opening_only=False, art_views=False, castle_portrait=False, approach_views=False,
        after_castle=None, player_port=None, river_yard=False, great_tower=False):
    art_views = art_views or castle_portrait or approach_views or after_castle is not None or player_port is not None or river_yard
    captures = {
        'camp','camp-night','rough-hall','timber-yard','mixed-masonry','watch-8-cue',
        'developed-castle','evacuation','income-18','settlement-after-breach',
    }
    if approach_views:
        captures.update({
            'track-gate-preview','track-gate-settled','watch-6-approach',
            'watch-15-cue','developed-castle-wide',
        })
    if river_yard:
        captures.update({'yard-plot-two', 'worked-yard', 'river-gate-settled', 'river-watch'})
    folder.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        size={"width":1280,"height":720}
        flags=[] if player_port is None else ['--remote-debugging-address=127.0.0.1',f'--remote-debugging-port={player_port}']
        recording={} if player_port is None else {'record_video_dir':folder,'record_video_size':size}
        browser=pw.chromium.launch(channel="chrome",headless=True,args=flags)
        ctx=browser.new_context(viewport=size,reduced_motion="no-preference",**recording)
        handed_off=False
        event_log=None if player_port is None else (folder/'events.jsonl').open('w')
        def emit_event(data):
            event_log.write(json.dumps({'segment':'player' if handed_off else 'setup',**data},ensure_ascii=False)+'\n')
            event_log.flush()
        def emit_from_page(source,data):
            if source['frame']==source['page'].main_frame and source['page'].url.startswith(url):
                emit_event(data)
        if event_log:
            ctx.expose_binding('recordHudPlay',emit_from_page)
            ctx.add_init_script(r'''(() => {
              const emit=(kind,detail) => window.recordHudPlay({elapsed:Math.round(performance.now()),kind,...detail});
              addEventListener('pointerup',event=>{
                const target=event.target.closest('button,a,canvas');
                if(target) emit('pointer',{x:event.clientX,y:event.clientY,button:event.button,target:target.tagName,
                  label:target.getAttribute('aria-label')||target.innerText});
              },{capture:true,passive:true});
              addEventListener('keydown',event=>{
                if(/^(Arrow(Left|Right|Up|Down)|Enter|Escape|Tab| |[\[\]qweascdfrhg+\-=])$/i.test(event.key)) emit('key',{key:event.key});
              },{passive:true});
              let previous='';
              setInterval(()=>{
                const text=document.querySelector('main')?.innerText;
                if(text && text!==previous) { previous=text; emit('game',{text}); }
              },500);
            })()''')
        page=ctx.new_page()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        asset_errors=[]
        asset_responses={}
        def model_url(url):
            return re.search(r'\.(?:glb|gltf)(?:\?|$)',url)
        def asset_response(response):
            if model_url(response.url):
                asset_responses[response.url]=response.status
                if response.status>=400:
                    asset_errors.append({'url':response.url,'status':response.status})
        def asset_failure(request):
            if model_url(request.url):
                asset_errors.append({'url':request.url,'error':request.failure})
        def browser_warning(message):
            if 'using fallback art' in message.text.lower():
                asset_errors.append({'warning':message.text})
        if art_views:
            page.on('requestfailed',asset_failure)
            page.on('response',asset_response)
            page.on('console',browser_warning)
        clock=monotonic()
        steps=[]
        def pin(key):
            return page.locator(f'[data-pin="{key}"]')
        def gold():
            return int(page.locator('[data-gold] b').inner_text())
        def screenshot(name):
            path=folder/(name+'.jpg')
            if not art_views or name!='camp':
                page.screenshot(path=path,quality=87)
                return
            from PIL import Image
            # A loaded HUD can precede the first shaded frame on a cold browser.
            for _ in range(24):
                page.screenshot(path=path,quality=87)
                with Image.open(path) as frame:
                    scene=frame.crop((360,180,920,470)).resize((70,36))
                    pixels=frame.crop((760,265,821,314)).getdata()
                    # The two approach builds share the blue hem on the authored main tent.
                    canvas_ready=not approach_views or sum(b>r*1.15 and b>=40 and g>r*.95 for r,g,b in pixels)>50
                    if len(scene.getcolors(70*36))>70 and canvas_ready:
                        return
                page.clock.run_for(300)
                page.wait_for_timeout(150)
            raise AssertionError('The opening canvas did not paint the settlement')
        def record(name,still=True):
            steps.append({"event":name,"seconds":round(monotonic()-clock,2),"visible":page.locator("main").inner_text(),"gold":gold()})
            (folder/"actions.json").write_text(json.dumps(steps,indent=2)+"\n")
            if still and (not art_views or name in captures):
                screenshot(name)
        def click(key):
            pin(key).click(timeout=5500)
        canvas=page.locator("canvas")
        def inspect(name):
            seen=[]
            for _ in range(75):
                canvas.press("]")
                current=pin("map-focus").locator("b").inner_text(timeout=1800)
                if current==name:
                    canvas.press("Enter")
                    return
                if current in seen and len(seen)>30: break
                seen.append(current)
            raise AssertionError(f"Cannot find {name!r} on the map: {seen}")
        def inspect_span(span):
            names={"west":"River span","meadow":"Meadow span","back":"Back span","track":"Track span"}
            if span=="track" and night>=7:
                inspect("Timber gate" if night<=8 and "Mixed masonry" not in page.locator("[data-stage]").inner_text() else "Stone gatehouse")
            else: inspect(names[span])
        def choice(name=None):
            if name:
                seen=[]
                for _ in range(32):
                    canvas.press("]")
                    text=pin("build-instruction").locator("b").inner_text()
                    if text.startswith(name): break
                    if text in seen: raise AssertionError((name,seen))
                    seen.append(text)
                else: raise AssertionError((name,seen))
            canvas.press("Enter")
        def confirm(project,price):
            before=gold()
            expect(pin('confirm')).to_be_visible()
            record(project+"-preview")
            page.clock.run_for(1300)
            click('confirm')
            expect(page.locator('[data-gold] b')).to_have_text(str(before-price))
            record(project+"-built")
            page.clock.run_for(450)
            if project in ("hall","palisade","track-gate","gatehouse","stone-back","shell-keep","fit-out"):
                record(project+"-in-progress")
            page.clock.run_for(1900)
        def build(project,price,raised=False,plot=None):
            names={"rough":"Main tent","hall":"Rough hall","yard":"Timber stack","cottage":"Cottage","second":"Second cottage",
                   "mason":"Mason’s yard","hold":"Timber strongpoint","stores":"Stores"}
            inspect(names[project])
            if project not in ('rough','hall'):
                if pin('change-site').is_visible():
                    click('change-site')
                choice('Raised shelf' if raised else plot)
            confirm(project,price)
        night=1
        def until_visible(locator):
            for _ in range(120):
                if locator.is_visible(): return
                page.clock.run_for(500)
            raise AssertionError("Watch cue failed to appear")
        def watch(order=False,evacuate=False):
            nonlocal night
            canvas.press('Space')
            if art_views and night==1:
                page.clock.run_for(3500)
                expect(page.locator('[data-phase]')).to_have_text('On watch 1')
                record('camp-night')
            if approach_views and night==6:
                until_visible(pin('threat'))
                page.clock.run_for(1000)
                expect(page.locator('[data-phase]')).to_have_text('On watch 6')
                record('watch-6-approach')
            if order:
                until_visible(pin('threat'))
                record(f'watch-{night}-cue')
                if pin('threat').evaluate("e=>e.tagName==='BUTTON'"): click('threat')
                page.clock.run_for(1000)
                record(f'watch-{night}-order')
            if evacuate:
                until_visible(pin('shelter-all'))
                record('residents-outside')
                click('shelter-all')
                page.clock.run_for(1800)
                record('evacuation')
            for _ in range(200):
                if page.locator('[data-phase]').inner_text()==f'Dawn · {night}': break
                page.clock.run_for(500)
            expect(page.locator('[data-phase]')).to_have_text(re.compile(rf'Dawn\s*·\s*{night}$'),timeout=150000)
            record('dawn-'+str(night))
            if night in (8,9,18):
                page.locator('[data-gold]').click()
                record('income-'+str(night))
                page.locator('[data-gold]').click()
            if page.locator('[data-watch]').inner_text().strip().lower().startswith('prepare'):
                canvas.press('Space')
            night+=1
        def afford(cost):
            while gold()<cost: watch()
        def repair(span):
            inspect_span(span)
            if pin('repair-span').is_visible():
                afford(1);click('repair-span');confirm('repair-'+span,1)
        try:
            origin=datetime.now(timezone.utc)
            page.clock.install(time=origin)
            page.goto(url)
            page.clock.pause_at(origin+timedelta(seconds=5))
            page.evaluate("""()=>{window.replayAnimationFrame=window.requestAnimationFrame;
                                  window.cancelReplayAnimationFrame=window.cancelAnimationFrame;
                                  window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),100);
                                  window.cancelAnimationFrame=id=>clearTimeout(id)}""")
            expect(page.locator('[data-gold] b')).to_have_text('4',timeout=20000)
            if art_views:
                page.wait_for_load_state('networkidle',timeout=35000)
                if asset_responses:
                    # Browser load completion precedes GLB decoding and scene replacement.
                    page.wait_for_timeout(2200)
            page.clock.run_for(1200)
            record('camp')
            if opening_only:
                page.clock.run_for(1500)
                build('rough',2)
                page.clock.run_for(1150)
                canvas.press('Space');record('watch-start')
                page.clock.run_for(2500);record('watch')
                return
            build('yard',2,plot='Plot 2' if river_yard else None)
            if river_yard:
                record('yard-plot-two')
            canvas=page.locator('canvas')
            canvas.press('e');canvas.press('c')
            watch();build('rough',2)
            if art_views: record('rough-hall')
            watch();build('hall',2)
            if river_yard:
                inspect('Work yard')
                click('work-yard')
                page.clock.run_for(6000)
                watch()
                page.clock.run_for(2600)
                inspect('Work yard')
                record('worked-yard')
                canvas.press('Escape')
                inspect('Lay low fence');choice('Track yard');confirm('low-fence',1)
                watch();inspect_span('track');click('raise');confirm('palisade',2)
                inspect('River span');click('span-gate');choice('River span');confirm('river-gate',1)
                canvas.press('Escape');canvas.press('-');canvas.press('-')
                page.clock.run_for(1800)
                record('river-gate-settled')
                canvas.press('Space');until_visible(pin('threat'))
                assert 'River span' in pin('threat').inner_text()
                record('river-watch')
                assert not errors and not asset_errors, (errors, asset_errors)
                return
            watch();inspect('Lay low fence');choice('Wide meadow yard');confirm('low-fence',2)
            watch();inspect_span('track');click('raise');confirm('palisade',2);build('cottage',4)
            watch();inspect_span('track');click('span-gate');choice('Track span');confirm('track-gate',1)
            if player_port is not None:
                record('track-gate-settled')
                canvas.press('Escape');canvas.press('Escape')
                page.clock.run_for(4500)
                expect(page.locator('[data-phase]')).to_have_text('Dawn · 5')
                expect(page.locator('[data-stage]')).to_have_text('Timber yard')
                expect(page.locator('[data-folk] b')).to_have_text('4/4')
                expect(page.locator('[data-gold] b')).to_have_text('4')
                assert not errors and not asset_errors, (errors,asset_errors)
                page.evaluate('''() => {
                    window.requestAnimationFrame=window.replayAnimationFrame;
                    window.cancelAnimationFrame=window.cancelReplayAnimationFrame;
                    delete window.replayAnimationFrame; delete window.cancelReplayAnimationFrame;
                }''')
                page.clock.resume()
                page.screenshot(path=folder/'start.png')
                handed_off=True
                ready={'kind':'handoff','elapsed':round(page.evaluate('performance.now()')),'url':url,
                       'cdp':f'http://127.0.0.1:{player_port}','phase':'Dawn · 5','gold':4,'beds':'4/4'}
                emit_event(ready)
                (folder/'ready.json').write_text(json.dumps(ready,indent=2)+'\n')
                print('Player session ready',flush=True)
                page.wait_for_event('close',timeout=0)
                return
            if approach_views: record('track-gate-settled')
            watch()
            if art_views: page.clock.run_for(1800)
            record('timber-yard')
            afford(4);build('second',4)
            expect(page.locator('[data-folk] b')).to_have_text('4/5')
            afford(3);build('mason',3)
            watch();repair('track');afford(4)
            canvas.press('g')
            page.clock.run_for(13000)
            inspect('Timber gate');click('stonegate');confirm('gatehouse',4)
            if art_views:
                expect(page.locator('[data-stage]')).to_have_text('Mixed masonry')
                record('mixed-masonry')
            watch(order=True)
            for span in ('back','west','track','meadow'):
                afford(4);repair(span);afford(3)
                inspect('Mason’s yard')
                click('masonry');choice({'west':'River span','meadow':'Meadow span','back':'Back span','track':'Track span'}[span]);confirm('stone-'+span,3)
            expect(page.locator('[data-stage]')).to_have_text('Stone curtain')
            record('closed-circuit')
            afford(4);build('hold',4,raised=not great_tower)
            afford(5);inspect('Timber strongpoint')
            click('refuge-tower' if great_tower else 'refuge-shell')
            confirm('great-tower' if great_tower else 'shell-keep',5)
            afford(5);build('stores',5)
            afford(3);inspect('Great tower' if great_tower else 'Shell keep');click('refuge-fit');confirm('fit-out',3)
            expect(page.locator('[data-stage]')).to_have_text('Developed Castle')
            expect(page.locator('[data-folk] b')).to_have_text('5/5')
            record('developed-castle')
            if after_castle:
                after_castle(page,canvas,folder)
                assert not errors and not asset_errors, (errors,asset_errors)
                return
            if approach_views:
                canvas.press('-');canvas.press('-')
                page.clock.run_for(2300)
                record('developed-castle-wide')
                canvas.press('=');canvas.press('=')
                page.clock.run_for(1200)
            if castle_portrait:
                canvas.press('Escape');canvas.press('Escape')
                canvas.press('-');canvas.press('-')
                page.clock.run_for(5000)
                page.screenshot(path=folder/'castle-portrait.jpg',quality=94)
                assert not errors and not asset_errors, (errors,asset_errors)
                return
            while night<18: watch(order=True)
            inspect('Stone gatehouse')
            if pin('toggle-gate').is_visible(): click('toggle-gate')
            canvas.press('r')
            page.clock.run_for(23500)
            record('open-gate')
            watch(evacuate=True)
            record('settlement-after-breach')
        finally:
            if errors: (folder/'page-errors.json').write_text(json.dumps(errors,indent=2))
            if asset_errors: (folder/'asset-errors.json').write_text(json.dumps(asset_errors,indent=2))
            if art_views: (folder/'model-responses.json').write_text(json.dumps(asset_responses,indent=2)+'\n')
            if not page.is_closed() and page.locator('main').count():
                page.screenshot(path=folder/'last-view.jpg',quality=86)
                (folder/'last-view.txt').write_text(page.locator('main').inner_text())
            video=page.video
            ctx.close()
            if video: Path(video.path()).rename(folder/'session.webm')
            browser.close()
            if event_log: event_log.close()
        assert not errors,errors
        assert not asset_errors,asset_errors


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output',type=Path)
    parser.add_argument('--great-tower',action='store_true',help='Earn the low-site tower branch of the castle')
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--opening',action='store_true')
    mode.add_argument('--art-views',action='store_true',help='Capture matched daylight, night and settlement stage views')
    mode.add_argument('--castle-portrait',action='store_true',help='Frame a wider portrait after earning Developed Castle')
    mode.add_argument('--approach-views',action='store_true',help='Capture the Track gate, active night and wider castle')
    mode.add_argument('--player-port',type=int,help='Hand off a recorded dawn-five session on this localhost CDP port')
    mode.add_argument('--river-yard',action='store_true',help='Staff a second-site work yard and fit a River gate')
    args=parser.parse_args()
    run(args.url,args.output,args.opening,args.art_views,args.castle_portrait,args.approach_views,
        player_port=args.player_port,river_yard=args.river_yard,great_tower=args.great_tower)
