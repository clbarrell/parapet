"""Compare the real portrait guard HUD during the tent purchase and first watch."""

import argparse
from datetime import datetime, timedelta, timezone
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import secrets
from shutil import copyfile
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[2]
spec = spec_from_file_location('controls30', root / 'round-30' / 'controls.py')
round30 = module_from_spec(spec)
spec.loader.exec_module(round30)
previous = round30.previous
prior = previous.prior
MODES = ('opening','funded','warning')

LAYOUT = r"""() => {
  const selectors = {
    tent: '[data-pin="object-name"]', soldier: '[data-pin="selected-soldiers"]',
    hire: '[data-pin="hire-guard"]', grain: '[data-pin="guard-grain"]',
    receipt: '[data-pin="construction-receipt"]', notice: '.alder-notice.shown',
    warning: '[data-pin="threat"]', dawn: '[data-dawn]', watch: '[data-watch]',
    build: '[data-build]', balance: '.alder-balance', clock: '.alder-clock', keys: '.alder-keys'
  };
  const visible = node => node && node.getClientRects().length &&
    getComputedStyle(node).visibility !== 'hidden'
  const round = value => Math.round(value * 100) / 100
  const box = rect => [rect.left, rect.top, rect.width, rect.height].map(round)
  const intersection = ([x,y,w,h], [a,b,c,d]) => [
    round(Math.max(0, Math.min(x+w,a+c)-Math.max(x,a))),
    round(Math.max(0, Math.min(y+h,b+d)-Math.max(y,b)))
  ]
  const measure = (node, name) => {
    const bounds = box(node.getBoundingClientRect())
    const [x,y,w,h] = bounds
    const hits = []
    for (const dy of [.18,.5,.82]) for (const dx of [.18,.5,.82]) {
      const top = document.elementFromPoint(x+w*dx, y+h*dy)
      hits.push(top ? {tag:top.tagName, key: top.closest('[data-pin]')?.dataset.pin ?? null,
        onTarget:node.contains(top)} : null)
    }
    const leaves = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    const lines = []
    for (let text; text = leaves.nextNode();) {
      if (!text.textContent.trim() || !visible(text.parentElement)) continue
      const range = document.createRange()
      range.selectNodeContents(text)
      for (const rect of range.getClientRects()) {
        if (rect.width && rect.height) lines.push({text:text.textContent.trim(), box:box(rect)})
      }
    }
    return {name, text:node.innerText, box:bounds, lines, hits, tag:node.tagName,
      enabled:node instanceof HTMLButtonElement && !node.disabled && node.getAttribute('aria-disabled')!=='true',
      insideViewport: x>=-.05 && y>=-.05 && x+w<=innerWidth+.05 && y+h<=innerHeight+.05,
      opacity:round(Number(getComputedStyle(node).opacity))}
  }
  const entries=Object.entries(selectors).map(([name,s])=>[name,document.querySelector(s)])
  const elements=entries.filter(([,node])=>visible(node)).map(([name,node])=>measure(node,name))
  const overlaps = []
  for (let i=0;i<elements.length;i++) for (let j=i+1;j<elements.length;j++) {
    const a=elements[i], b=elements[j]
    const [w,h]=intersection(a.box,b.box)
    if (w<.5 || h<.5) continue
    const textHits = (from,to) => from.lines.filter(line => {
      const [x,y] = intersection(line.box,to.box)
      return x>=.5 && y>=.5
    }).map(line => line.text)
    overlaps.push({first:a.name,second:b.name,boxOverlap:[w,h],
      firstTextAgainstSecondBox:textHits(a,b),secondTextAgainstFirstBox:textHits(b,a)})
  }
  return {viewport:[innerWidth,innerHeight], elements, overlaps}
}"""


def frame(page, output, name, records, **notes):
    previous.read(page, output, name, records, layout=page.evaluate(LAYOUT), **notes)


def press(page, locator):
    point = tuple(round(value) for value in previous.center(locator))
    result = previous.hit(page,point)
    page.touchscreen.tap(*point)
    return {'point':point, 'hit':result}


def funded_pitch(page, game):
    game.pin('cancel').tap()
    game.watch.tap()
    expect(game.phase).to_have_text('On watch 1')
    prior.until(page, lambda: game.phase.inner_text() == 'Dawn · 1', step=500)
    assert game.gold() == 5
    game.advance(7700)
    page.locator('[data-build]').tap()
    page.locator('[data-build-category="military"]').tap()
    page.locator('[data-build-project="guard-tent"]').tap()
    page.touchscreen.tap(211,380)
    expect(game.pin('quote')).to_contain_text('Guard tent · 2 gold')


def hire_first(page, output, records, funded=False):
    game = round30.touch_setup(page,output,True)
    if funded:
        funded_pitch(page,game)
    round30.trace(page)
    press(page,game.pin('confirm'))
    assert game.gold() == (3 if funded else 1)
    hire = game.pin('hire-guard')
    expect(hire).to_contain_text('1 gold')
    frame(page, output, '01-pitched-tent', records)
    touch = press(page,hire)
    frame(page, output, '02-immediate-hire', records, tap=touch, nativeEvents=round30.events(page))
    assert game.gold() == (2 if funded else 0)
    expect(page.locator('[data-army-count]')).to_have_text('1')
    return game


def opening(page, output, records):
    game = hire_first(page,output,records)
    grain_button = game.pin('guard-grain')
    expect(grain_button).to_have_text('Guard grain')
    touch = press(page,grain_button)
    page.clock.run_for(120)
    frame(page, output, '03-daytime-grain-order', records, tap=touch, nativeEvents=round30.events(page))
    expect(game.pin('selected-soldiers')).to_contain_text('Grain cart')
    expect(page.locator('.alder-notice')).to_contain_text('ordered to guard the grain')
    page.clock.run_for(6500)
    frame(page, output, '04-daytime-guard-posted', records)
    expect(game.pin('selected-soldiers')).to_contain_text('Posted at Grain cart')


def funded(page, output, records):
    game = hire_first(page,output,records,funded=True)
    hire = game.pin('hire-guard')
    expect(hire).to_be_enabled()
    page.clock.run_for(450)
    frame(page, output, '03-funded-second-hire-option', records)
    page.wait_for_timeout(650)
    touch = press(page,hire)
    frame(page, output, '04-funded-second-hired', records, tap=touch, nativeEvents=round30.events(page))
    expect(page.locator('[data-army-count]')).to_have_text('2')
    assert game.gold() == 1


def warning(page, output, records):
    game = hire_first(page,output,records)
    page.clock.run_for(2600)
    game.watch.tap()
    expect(game.phase).to_have_text('On watch 1')
    cue = game.pin('threat')
    prior.until(page, lambda: cue.is_visible() and cue.evaluate(
        "node => node.matches('button:not(:disabled)')"), step=120, limit=23000)
    page.clock.run_for(170)
    frame(page, output, '03-first-live-warning', records)
    touch = press(page,cue)
    page.clock.run_for(120)
    frame(page, output, '04-first-warning-order', records, tap=touch, nativeEvents=round30.events(page))
    expect(page.locator('.alder-notice')).to_contain_text('ordered to guard the grain')
    prior.until(page, lambda: game.phase.inner_text() == 'Dawn · 1', step=250)
    page.clock.run_for(500)
    frame(page, output, '05-first-warning-dawn', records)


def capture(url, output, mode):
    assert urlsplit(url).path == '/' and not urlsplit(url).query
    output.mkdir(parents=True, exist_ok=True)
    records, errors = [], []
    failure = None
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=previous.PORTRAIT, has_touch=True, is_mobile=True,
                                reduced_motion='no-preference')
        page.set_default_timeout(3000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        start = datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(seconds=8))
        page.evaluate("""() => {
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100)
          window.cancelAnimationFrame = id => clearTimeout(id)
        }""")
        page.wait_for_load_state('networkidle')
        page.clock.run_for(1300)
        try:
            assert page.evaluate("matchMedia('(pointer: coarse)').matches")
            {'opening':opening, 'funded':funded, 'warning':warning}[mode](page,output,records)
            assert not errors, errors
        except Exception as error:
            failure = str(error)
            frame(page, output, 'last-view', records)
            raise
        finally:
            prior.save(output / 'run.json', {'url':url, 'method':mode, 'viewport':previous.PORTRAIT,
                'bundle':page.locator('script[type="module"][src]').first.get_attribute('src'),
                'errors':errors, 'failure':failure, 'records':records})
            browser.close()


def pair(base, candidate, output):
    key_path = output / 'key.json'
    names = ['baseline','candidate']
    secrets.SystemRandom().shuffle(names)
    key = json.loads(key_path.read_text()) if key_path.exists() else dict(zip('AB',names))
    for letter, name in key.items():
        src, other = (base,candidate) if name=='baseline' else (candidate,base)
        for mode in MODES:
            for frame_path in sorted((src/mode).glob('*.jpg')):
                if not (other/mode/frame_path.name).is_file():
                    continue
                dst = output/'blind'/letter/mode
                dst.mkdir(parents=True,exist_ok=True)
                copyfile(frame_path,dst/frame_path.name)
            if (src/mode/'run.json').is_file():
                copyfile(src/mode/'run.json',output/f'{name}-{mode}.json')
    prior.save(key_path,key)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command',required=True)
    run = commands.add_parser('capture')
    run.add_argument('url')
    run.add_argument('output',type=Path)
    run.add_argument('mode',choices=MODES)
    package = commands.add_parser('pair')
    for name in ('base','candidate','output'):
        package.add_argument(name,type=Path)
    args=parser.parse_args()
    if args.command=='capture':
        capture(args.url,args.output,args.mode)
    else:
        pair(args.base,args.candidate,args.output)
