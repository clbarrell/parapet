"""Capture the same fence inspection, refocus, night watch and earnings in both games."""
import argparse
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


def capture(url, folder, ffmpeg):
    folder.mkdir(parents=True, exist_ok=False)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        size = dict(width=1280, height=720)
        ctx = browser.new_context(viewport=size, record_video_dir=tmp, record_video_size=size)
        page = ctx.new_page()
        page.goto(url)
        expect(page.locator('[data-gold] b')).to_have_text('4')
        page.wait_for_load_state('networkidle')
        page.wait_for_timeout(1300)
        trace = []
        def note(name):
            trace.append(dict(event=name, time=round(page.evaluate('performance.now()') / 1000, 2),
                              hud=page.locator('main').inner_text()))
        def still(name):
            note(name)
            page.screenshot(path=folder / (name+'.jpg'), quality=86)
        def pause(ms=700):
            page.wait_for_timeout(ms)
        def click(x, y):
            page.mouse.click(x, y)
            pause(300)
        def key(name):
            page.locator('canvas').press(name)
        # Same wide enclosure and work yard as the recorded round-22 opening.
        click(710,544)
        click(744,630)
        page.locator('[data-pin="confirm"]').click()
        pause(550)
        click(549,201)
        page.locator('[data-pin="confirm"]').click()
        expect(page.locator('[data-gold] b')).to_have_text('0')
        pause(2200)
        note('film-start')
        page.mouse.move(570,626,steps=6)
        pause(850)
        still('01-hover')
        click(570,626)
        still('02-inspect')
        click(765,313)
        still('03-hall')
        click(570,626)
        still('04-switch')
        key('Escape')
        click(1150,550)
        key('e')
        for x,y in [(1010,512),(422,340),(905,480)]:
            page.mouse.move(x,y,steps=8)
            pause(420)
        still('05-range')
        page.mouse.click(905,480,button='right')
        pause(400)
        still('06-order')
        page.locator('[data-watch]').click()
        # Maud is already covering the approach. Let both watches play from that post.
        pause(1300)
        still('07-watch')
        expect(page.locator('[data-phase]')).to_contain_text('Dawn',timeout=70000)
        pause(650)
        still('08-dawn')
        pause(1500)
        page.locator('[data-gold]').click()
        pause(200)
        still('09-income')
        pause(1700)
        note('film-end')
        video=page.video
        ctx.close()
        browser.close()
        subprocess.run([ffmpeg,'-nostdin','-v','error','-i',str(video.path()),'-vf','fps=20',
                        '-an','-c:v','libx264','-crf','24','-threads','2','-movflags','+faststart',
                        str(folder/'play.mp4')],check=True)
        (folder/'trace.json').write_text(json.dumps(trace,indent=2,ensure_ascii=False)+'\n')


def package(previous, candidate, previous_castle, candidate_castle, output):
    import random
    output.mkdir(parents=True, exist_ok=True)
    key={}
    sources=[(previous.name,previous,previous_castle), (candidate.name,candidate,candidate_castle)]
    random.Random('alder-map-'+candidate.name).shuffle(sources)
    for label,(revision,route,castle) in zip(('A','B'),sources):
        target=output/label
        target.mkdir(exist_ok=True)
        for p in route.glob('*.jpg'):
            shutil.copyfile(p,target/p.name)
        shutil.copyfile(castle/'masonry-actions.jpg',target/'10-masons-yard.jpg')
        shutil.copyfile(route/'play.mp4',target/'play.mp4')
        key[label]={'revision':revision,'film_sha256':hashlib.sha256((target/'play.mp4').read_bytes()).hexdigest()}
    (output.parent/'comparison-key.json').write_text(json.dumps(key,indent=2)+'\n')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    commands=parser.add_subparsers(dest='command',required=True)
    film=commands.add_parser('capture')
    film.add_argument('url')
    film.add_argument('output',type=Path)
    film.add_argument('ffmpeg')
    paired=commands.add_parser('pair')
    paired.add_argument('previous',type=Path)
    paired.add_argument('candidate',type=Path)
    paired.add_argument('previous_castle',type=Path)
    paired.add_argument('candidate_castle',type=Path)
    paired.add_argument('output',type=Path)
    args=parser.parse_args()
    if args.command=='capture':
        capture(args.url,args.output,args.ffmpeg)
    else:
        package(args.previous,args.candidate,args.previous_castle,args.candidate_castle,args.output)
