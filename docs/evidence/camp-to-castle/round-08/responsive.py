"""Record opening scenery, HUD bounds and tappable targets on three viewport sizes."""
import sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
url,out=sys.argv[1],Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True)
 for name,w,h,touch in [('desktop',1280,720,False),('phone',390,844,True),('landscape',844,390,True)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=touch,is_mobile=touch)
  p=ctx.new_page()
  errors=[]
  p.on('pageerror',lambda error:errors.append(str(error)))
  p.goto(url);expect(p.locator('canvas')).to_be_visible(timeout=15000);p.wait_for_timeout(1400)
  p.screenshot(path=out/(name+'.jpg'),quality=92)
  info=p.evaluate("""() => {
    const rect=e=>{const {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height].map(Math.round)};
    return {view:[innerWidth,innerHeight],overflow:document.documentElement.scrollWidth>innerWidth,
      hud:[...document.querySelectorAll('.alder-hud [data-gold],.alder-hud [data-grain],.alder-hud [data-folk],.alder-hud [data-phase]')].map(e=>[e.innerText,rect(e)]),
      map:[...document.querySelectorAll('.alder-pins button')].filter(e=>e.offsetWidth&&e.offsetHeight).map(e=>{
        const r=e.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return {key:e.dataset.pin,name:e.getAttribute('aria-label'),box:rect(e),hit:hit===e||e.contains(hit)}
      }),text:document.querySelector('main').innerText}
  }""")
  info['errors']=errors
  (out/(name+'.json')).write_text(json.dumps(info,indent=2)+'\n')
  print(name,len(info['map']),'landmarks, hud',info['hud'],'page errors',errors,flush=True)
  ctx.close()
 browser.close()
