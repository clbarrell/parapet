import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { pipeline } from 'node:stream/promises'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const {values:flags, positionals} = parseArgs({
  allowPositionals:true,
  options:{preset:{type:'string'},all:{type:'boolean'}, 'no-video':{type:'boolean'}, baseline:{type:'string'}, out:{type:'string'}, help:{type:'boolean'}}
})
if(flags.help){
  console.log('npm run preview -- [training-yard | archery-range | stable | scout | assault | melee | MODEL | --all] [--no-video] [--preset FILE] [--out FOLDER] [--baseline FOLDER]')
  process.exit(0)
}
if(positionals.length>1 || flags.all && positionals.length) throw Error('Choose one model or --all.')
if(flags.all && flags.preset)throw Error('A preset applies to one model. Choose a model instead of --all.')
const preset=flags.preset?await readFile(flags.preset,'utf8'):undefined
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g,'-')
const requested = slug(positionals[0] || 'training-yard')
if(!/^[a-z0-9]/.test(requested)) throw Error('Expected a model name.')
const root = fileURLToPath(new URL('../',import.meta.url))
const output = resolve(flags.out || join(root,'workshop-output',flags.all?'catalogue':requested))
if(flags.baseline && resolve(flags.baseline)===output) throw Error('Choose a different --out directory to preserve the baseline.')
const viewport={width:960,height:600}
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,open:false,hmr:false}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
  const page=await browser.newPage({viewport})
  page.setDefaultTimeout(30000)
  const url=server.resolvedUrls.local[0]
  const frames=[]
  let failure
  page.on('pageerror',err=>{failure=err;console.error(err.message)})
  async function open(id,env='isolated'){
    await page.goto(url+'?manor&workshop='+encodeURIComponent(id)+'&env='+env+'&capture=1')
    await page.waitForFunction(()=>window.workshop?.ready===true).catch(err=>{throw failure || err})
    if(preset!==undefined)await page.evaluate(async preset=>{
      window.workshop.tools.import(preset)
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    },preset)
    return page.evaluate(()=>{
      const {models,name,duration,poses}=window.workshop
      return {models,name,duration,poses}
    })
  }
  async function frame(camera,time=0,video=false){
    const image=await page.evaluate(async ({camera,time,video})=>{
      const w=window.workshop
      if(camera)w.camera(camera)
      w.seek(time)
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      const canvas=document.querySelector('#app canvas')
      return canvas.toDataURL(video?'image/jpeg':'image/png',.92).split(',')[1]
    },{camera,time,video})
    if(failure)throw failure
    return Buffer.from(image,'base64')
  }
  async function shot(label,camera,time,image=undefined){
    const file=String(frames.length+1).padStart(2,'0')+'-'+slug(label)+'.png'
    image??=await frame(camera,time)
    await writeFile(join(output,file),image)
    frames.push({label,image:image.toString('base64'),file})
  }

  const aliases={'training-yard':'yard','archery-range':'range','great-hall':'hall','storehouse':'store','timber-yard':'wood','fishing-dock':'dock','palisade':'wall','stone-keep':'keep','stone-gatehouse':'gatehouse','windmill':'mill','watchtower':'watch'}
  let id=aliases[requested] || requested
  let info=await open(flags.all?'hall':id)
  const model=info.models.find(m=>m.id===id || slug(m.name)===requested)
  if(!flags.all && !model)throw Error('Choose a model from '+info.models.map(m=>m.id).join(', '))
  await mkdir(output,{recursive:true})
  if(flags.all){
    for(const m of info.models){
      console.log(m.name)
      if(m.name!==info.name)info=await open(m.id)
      await shot(m.name,'close')
    }
  }else{
    id=model.id
    if(info.name!==model.name)info=await open(id)
    const {name,poses,duration}=info
    console.log('Capturing '+name)
    const action=id==='scout'?poses.filter(p=>['Mount','Ride','Dismount'].includes(p.name)):poses.length===6?poses.slice(2,5):poses.slice(0,3)
    const at=action[id==='scout'?0:1]?.time || 0
    for(const camera of ['Game','Close','High','Front','Side','Rear'])await shot(camera,camera.toLowerCase(),at)
    const isolated=await frame('context',at)
    const village=await open(id,'village')
    const detail=id==='range'||id==='yard'||id==='stable'||id==='scout'||id==='assault'||id==='melee'?'action':'close'
    for(const pose of action)await shot(pose.name,detail,pose.time)
    if(detail==='action'){
      const beats=[]
      for(const pose of village.poses){
        const image=await frame(detail,pose.time)
        const seconds=(Math.round(pose.time*30)/30).toFixed(2)
        beats.push({label:pose.name+'   ·   '+seconds+'s',image:image.toString('base64')})
      }
      await sheet(page,beats,name+'   /   Poses',join(output,'poses.png'))
    }
    if(duration>0 && !flags['no-video']){
      console.log('Recording activity')
      await movie(join(output,'activity.webm'),duration,t=>frame(t===0?(id==='stable'||id==='scout'||id==='assault'||id==='melee'?'action':'close'):null,t,true))
    }
    await shot('Village','context',at)
    await shot('Isolated','context',at,isolated)
    await open(id,'castle')
    await shot('Castle','context',at)
  }
  const title=flags.all?'Building catalogue':info.name
  await page.goto('about:blank')
  await sheet(page,frames,title,join(output,'sheet.png'))
  if(flags.baseline){
    const pairs=[]
    for(const f of frames){
      const before=await readFile(join(flags.baseline,f.file))
      pairs.push({label:'Before   /   '+f.label,image:before.toString('base64')},{...f,label:'After   /   '+f.label})
    }
    await sheet(page,pairs,title,join(output,'comparison.png'),2)
  }
  console.log(output)
} finally {
  await browser?.close()
  await server.close()
}

// Playwright downloads a matching MJPEG → VP9 encoder with Chromium.
async function movie(file,duration,getFrame){
  const pkg=dirname(fileURLToPath(import.meta.resolve('playwright-core/package.json')))
  const {browsers}=JSON.parse(await readFile(join(pkg,'browsers.json'),'utf8'))
  const revision=browsers.find(b=>b.name==='ffmpeg').revision
  let dir=chromium.executablePath()
  while(!basename(dir).startsWith('chromium-') && dirname(dir)!==dir)dir=dirname(dir)
  const binary={darwin:'ffmpeg-mac',win32:'ffmpeg-win64.exe',linux:'ffmpeg-linux'}[process.platform]
  const encoder=process.env.FFMPEG_PATH || join(dirname(dir),'ffmpeg-'+revision,binary)
  const fps=30
  const proc=spawn(encoder,['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-cpu-used','8','-b:v','2400k','-deadline','realtime',file],{stdio:['pipe','ignore','inherit']})
  async function* frames(){
    for(let i=0;i<duration*fps;i++)yield await getFrame(i/fps)
  }
  try{
    const [[code]]=await Promise.all([once(proc,'close'),pipeline(frames(),proc.stdin)])
    if(code!==0)throw Error('Could not encode '+file)
  }finally{
    proc.kill()
  }
}

async function sheet(page,frames,title,file,cols=3){
  const data=await page.evaluate(async ({frames,title,cols})=>{
    const canvas=document.createElement('canvas')
    const pad=30, gap=18, w=cols===3?512:640, h=w*5/8
    canvas.width=pad*2+cols*w+(cols-1)*gap
    canvas.height=110+Math.ceil(frames.length/cols)*(h+54)
    const ctx=canvas.getContext('2d')
    const wash=ctx.createLinearGradient(0,0,0,canvas.height)
    wash.addColorStop(0,'#293831')
    wash.addColorStop(.3,'#17241f')
    wash.addColorStop(1,'#0c1513')
    ctx.fillStyle=wash
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='#edc87f'
    ctx.font='bold 15px sans-serif'
    ctx.letterSpacing='3px'
    ctx.fillText('THE MANOR    /    WORKSHOP',pad,34)
    ctx.letterSpacing='0px'
    ctx.fillStyle='#fff0d5'
    ctx.font='bold 42px Georgia, serif'
    ctx.fillText(title,pad,82)
    for(const [i,f] of frames.entries()){
      const image=new Image()
      image.src='data:image/png;base64,'+f.image
      await image.decode()
      const x=pad+(i%cols)*(w+gap), y=110+Math.floor(i/cols)*(h+54)
      ctx.strokeStyle='#a68851'
      ctx.strokeRect(x-.5,y-.5,w+1,h+1)
      ctx.drawImage(image,x,y,w,h)
      ctx.fillStyle='#dfb872'
      ctx.font='bold 15px monospace'
      ctx.fillText(String(i+1).padStart(2,'0'),x,y+h+27)
      ctx.fillStyle='#fff0d5'
      ctx.font='20px Georgia, serif'
      ctx.fillText(f.label,x+33,y+h+27)
    }
    return canvas.toDataURL().split(',')[1]
  },{frames,title,cols})
  await writeFile(file,Buffer.from(data,'base64'))
}
