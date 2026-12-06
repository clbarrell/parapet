import sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
url, directory, port=sys.argv[1:]
out=Path(directory)
out.mkdir(parents=True, exist_ok=False)
size={"width":1280,"height":720}
with sync_playwright() as pw, (out/'events.jsonl').open('w') as log:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--remote-debugging-address=127.0.0.1',f'--remote-debugging-port={port}'])
    ctx=browser.new_context(viewport=size,record_video_dir=out,record_video_size=size)
    def emit(source,data):
        if source['frame']==source['page'].main_frame:
            log.write(json.dumps(data,ensure_ascii=False)+'\n')
            log.flush()
    ctx.expose_binding('recordHudPlay',emit)
    ctx.add_init_script("""(() => {
      const emit=(kind,detail) => window.recordHudPlay({elapsed:Math.round(performance.now()),kind,...detail});
      addEventListener('pointerup',e=>{const a=e.target.closest('button,a,canvas'); if(a)emit('pointer',{x:e.clientX,y:e.clientY,button:e.button,target:a.tagName,label:a.getAttribute('aria-label')||a.innerText})},{capture:true,passive:true});
      addEventListener('keydown',e=>{if(/^(Arrow(Left|Right|Up|Down)|Enter|Escape|Tab|Space|[qweascdrh +-=])$/i.test(e.key))emit('key',{key:e.key})},{passive:true});
      addEventListener('DOMContentLoaded',()=>{let previous=''; setInterval(()=>{const text=document.querySelector('main')?.innerText;if(text && text!==previous){emit('game',{text});previous=text;}},500);});
    })()""")
    page=ctx.new_page()
    page.goto(url)
    page.locator('canvas').wait_for()
    page.screenshot(path=out/'start.png')
    print('Player session ready',flush=True)
    page.wait_for_event('close',timeout=0)
    video=page.video
    ctx.close()
    Path(video.path()).rename(out/'session.webm')
    browser.close()
