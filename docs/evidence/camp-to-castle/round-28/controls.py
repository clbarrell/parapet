"""Replay first-watch warning commands from a paid wooden fort."""

import argparse
from datetime import datetime, timedelta, timezone
import importlib.util
import json
from pathlib import Path
import secrets
import shutil
import sys
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright


sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[1]


def module(name, file):
    spec = importlib.util.spec_from_file_location(name, file)
    imported = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(imported)
    return imported


previous = module('night25', root / 'round-25' / 'controls.py')
later = module('campaign27', root / 'round-27' / 'campaign.py')
MAUD = (368, 234)
GUARD = (520, 416)
VIEWPORT = {'width':1280, 'height':720}


def save(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


def record(page, folder, label, *, photo=True, **details):
    reading = page.locator('main').evaluate('''main => {
      const text = q => {
        const e=main.querySelector(q);
        return e && e.getClientRects().length ? e.innerText : null;
      };
      return Object.fromEntries(Object.entries({phase:'[data-phase]', gold:'[data-gold] b',
        grain:'[data-grain] b', beds:'[data-folk] b', soldiers:'[data-army-count]',
        resident:'[data-pin="resident"]', cue:'[data-pin="threat"]', notice:'.alder-notice.shown',
        keys:'.alder-keys', dawn:'[data-dawn]'}).map(([k,v])=>[k,text(v)]));
    }''')
    if photo:
        page.screenshot(path=folder / f'{label}.jpg', quality=81)
    return {'step':label, **reading, **details}


def roster(page, keep_open=False):
    page.locator('[data-garrison]').click()
    squads = [{'id':button.get_attribute('data-squad'), 'info':button.inner_text().replace('\n',' · '),
               'selected':button.get_attribute('aria-pressed')} for button in page.locator('[data-squad]').all()]
    if not keep_open:
        page.locator('[data-close-garrison]').click()
    return squads


def until(page, predicate, *, step=250, limit=65_000):
    for _ in range(0,limit,step):
        if predicate():
            return
        page.clock.run_for(step)
    raise AssertionError(page.locator('main').inner_text())


def opening(page, folder, records, selected):
    game = later.Campaign(page, folder, 'controls')
    game.build('fence', 'Track yard')
    game.build('guard-tent', 'Plot 1')
    game.hire('garrison')
    expect(game.treasury).to_have_text('0')
    expect(page.locator('[data-army-count]')).to_have_text('1')
    game.canvas.press('e')
    expect(game.pin('resident')).to_contain_text('Maud')
    page.mouse.click(*MAUD,button='right')
    expect(page.locator('.alder-notice')).to_contain_text('Maud ordered')
    game.advance(7000)
    records.append(record(page, folder, 'maud-post', photo=False, click=MAUD))
    game.canvas.press('m')
    game.close_garrison()
    page.mouse.click(*GUARD,button='right')
    expect(page.locator('.alder-notice')).to_contain_text('soldier ordered to ground')
    game.advance(6500)
    if not selected:
        game.canvas.press('Escape')
    squads = roster(page)
    assert len(squads)==1 and (squads[0]['selected']=='true')==selected, squads
    records.append(record(page, folder, '01-before-watch', squads=squads, guardClick=GUARD))
    game.watch.click()
    expect(game.phase).to_have_text('On watch 1')
    return game


def night(page, folder, records, action, revised):
    selected = action != 'maud'
    game = opening(page, folder, records, selected)
    cue = game.pin('threat')
    until(page, cue.is_visible, step=120, limit=23000)
    page.clock.run_for(120)
    ring = previous.ring_center(previous.capture(page))
    records.append(record(page, folder, '02-warning', ring=ring))
    if action=='ring':
        assert page.evaluate('([x,y])=>document.elementFromPoint(x,y).tagName', ring)=='CANVAS'
        page.mouse.click(*ring)
    elif action=='maud':
        expect(cue).to_contain_text('Maud')
        cue.click()
    else:
        game.canvas.press('f')
    page.clock.run_for(120)
    receipt = page.locator('.alder-notice').inner_text()
    soldiers_ordered = revised and action=='keyboard'
    if soldiers_ordered:
        assert 'Maud' not in receipt and ('soldier' in receipt.lower() or 'guard' in receipt.lower()), receipt
    else:
        assert 'Maud ordered' in receipt, receipt
    records.append(record(page, folder, '03-order', input=action, order=receipt,
                          ringLit=bool(previous.ring_pixels(previous.capture(page)))))
    if action=='ring':
        page.mouse.click(*ring)
    elif action=='keyboard':
        game.canvas.press('f')
    else:
        expect(cue).to_be_hidden()
    page.clock.run_for(120)
    repeat = page.locator('.alder-notice').inner_text()
    assert repeat == receipt, (receipt,repeat)
    records.append(record(page, folder, '04-company', squads=roster(page, keep_open=True), repeat=repeat))
    game.close_garrison()
    if action=='keyboard':
        frames=[]
        for index in range(17):
            if index:
                page.clock.run_for(500)
            frames.append(previous.capture(page).resize((896,504),Image.Resampling.LANCZOS))
        frames[0].save(folder/'movement.webp',save_all=True,append_images=frames[1:],duration=250,loop=0,
                       quality=76,method=4)
    else:
        page.clock.run_for(8000)
    records.append(record(page, folder, '05-post', squads=roster(page)))
    until(page, lambda:game.phase.inner_text()=='Dawn · 1', step=800)
    records.append(record(page, folder, '06-dawn', squads=roster(page)))
    if soldiers_ordered:
        expect(page.locator('[data-dawn]')).to_contain_text('Guard drove off the prowler')


def daylight(page, folder, records):
    game=later.Campaign(page,folder,'controls')
    game.build('fence','Track yard')
    game.build('guard-tent','Plot 1')
    game.hire('garrison')
    game.canvas.press('e')
    game.canvas.press('c')
    for number in range(1,7):
        game.night(number)
        if number == 1:
            game.build('yard','Plot 1')
        if number == 4:
            game.build('palisade')
    game.watch.click()
    expect(game.phase).to_have_text('Day 7 · First light')
    forecast=page.locator('[data-pin^="siege-"]').first
    expect(forecast).to_be_visible()
    front=forecast.get_attribute('data-pin').removeprefix('siege-')
    name=later.FRONT_NAMES[front]
    game.canvas.press('m')
    game.close_garrison()
    game.canvas.press('f')
    expect(page.locator('.alder-notice')).to_contain_text(f'1 soldier ordered to {name}')
    records.append(record(page,folder,'daylight-f',forecast=forecast.inner_text(),input='F'))
    game.advance(12000)
    squads=roster(page,keep_open=True)
    assert len(squads)==1 and squads[0]['info'].endswith(name) and squads[0]['selected']=='true',squads
    records.append(record(page,folder,'daylight-post',squads=squads))
    game.close_garrison()
    game.watch.click()
    expect(game.phase).to_contain_text('attackers')
    records.append(record(page,folder,'daylight-battle',photo=False,squads=roster(page)))


def capture(url, folder, action, revised):
    assert urlsplit(url).path=='/' and not urlsplit(url).query
    folder.mkdir(parents=True, exist_ok=True)
    records, errors = [], []
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        motion='no-preference' if action=='keyboard' else 'reduce'
        page=browser.new_page(viewport=VIEWPORT, reduced_motion=motion)
        page.on('pageerror',lambda error: errors.append(str(error)))
        start=datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start+timedelta(seconds=8))
        # Fixed frame sampling advances the ordinary simulation via the browser clock.
        page.evaluate('''() => {
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100);
          window.cancelAnimationFrame = id => clearTimeout(id);
        }''')
        page.wait_for_load_state('networkidle')
        page.clock.run_for(1300)
        try:
            if action=='daylight':
                daylight(page,folder,records)
            else:
                night(page,folder,records,action,revised)
            assert not errors, errors
        except Exception:
            records.append(record(page,folder,'last-view'))
            raise
        finally:
            save(folder/'run.json',{'url':url, 'bundle':page.locator('script[type="module"][src]').first.get_attribute('src'),
                                    'method':action, 'motionPreference':motion, 'errors':errors, 'records':records})
            browser.close()


def pair(base,candidate,output):
    entries=[('prior',base),('revised',candidate)]
    if (output/'key.json').exists():
        mapping=json.loads((output/'key.json').read_text())
        entries.sort(key=lambda item: item[0]!=mapping['A'])
    else:
        secrets.SystemRandom().shuffle(entries)
    key={}
    for letter,(label,source) in zip('AB',entries):
        run=json.loads((source/'run.json').read_text())
        assert run['method']=='keyboard' and run['motionPreference']=='no-preference' and not run['errors']
        steps={entry['step']:entry for entry in run['records']}
        assert steps['01-before-watch']['squads']==[{'id':'1','info':'Guards · 1 · In the yard','selected':'true'}]
        assert steps['02-warning']['ring']==[670,552] and 'Track rails' in steps['02-warning']['cue']
        command='Maud ordered to guard the grain' if label=='prior' else '1 soldier ordered to guard the grain'
        assert steps['03-order']['order']==steps['04-company']['repeat']==command
        assert not steps['03-order']['cue'] and not steps['03-order']['ringLit']
        company='In the yard' if label=='prior' else 'Marching'
        assert steps['04-company']['squads'][0]['info'].endswith(company)
        assert steps['06-dawn']['grain']=='3' and steps['06-dawn']['gold']=='2'
        assert steps['06-dawn']['dawn'].endswith('Grain safe' if label=='prior' else 'Guard drove off the prowler')
        with Image.open(source/'movement.webp') as clip:
            assert clip.n_frames==17 and clip.size==(896,504)
        target=output/'blind'/letter
        target.mkdir(parents=True,exist_ok=True)
        frames=sorted(source.glob('[0-9][0-9]-*.jpg'))
        assert len(frames)==6
        for frame in frames:
            shutil.copyfile(frame,target/frame.name)
        shutil.copyfile(source/'movement.webp',target/'movement.webp')
        shutil.copyfile(source/'run.json',output/f'{label}.json')
        key[letter]=label
    save(output/'key.json',key)


def regression(base,candidate,output,action):
    checks={}
    for version,folder in [('prior',base),('revised',candidate)]:
        run=json.loads((folder/'run.json').read_text())
        assert run['method']==action and not run['errors']
        assert run['bundle']==json.loads((output/f'{version}.json').read_text())['bundle']
        steps={entry['step']:entry for entry in run['records']}
        if action=='daylight':
            assert steps['daylight-f']['notice']=='1 soldier ordered to Meadow span'
            for name in ('daylight-post','daylight-battle'):
                assert steps[name]['squads']==[{'id':'1','info':'Guards · 1 · Meadow span','selected':'true'}]
        else:
            assert 'Maud' in steps['02-warning']['cue'] and steps['02-warning']['ring']==[670,552]
            assert steps['03-order']['order']=='Maud ordered to guard the grain'
            assert not steps['03-order']['ringLit'] and not steps['03-order']['cue']
            assert steps['06-dawn']['grain']=='3' and steps['06-dawn']['squads'][0]['selected']==str(action=='ring').lower()
        checks[version]=run
    output.mkdir(parents=True,exist_ok=True)
    source='daylight-post' if action=='daylight' else '03-order'
    shutil.copyfile(candidate/f'{source}.jpg',output/f'{action}.jpg')
    save(output/f'{action}.json',checks)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    commands=parser.add_subparsers(dest='command',required=True)
    run=commands.add_parser('capture')
    run.add_argument('url')
    run.add_argument('output',type=Path)
    run.add_argument('action',choices=['keyboard','ring','maud','daylight'])
    run.add_argument('--revised',action='store_true')
    package=commands.add_parser('pair')
    check=commands.add_parser('regression')
    check.add_argument('action',choices=['maud','ring','daylight'])
    for command in (package,check):
        for field in ('base','candidate','output'):
            command.add_argument(field,type=Path)
    args=parser.parse_args()
    if args.command=='capture':
        capture(args.url,args.output,args.action,args.revised)
    elif args.command=='pair':
        pair(args.base,args.candidate,args.output)
    else:
        regression(args.base,args.candidate,args.output,args.action)
