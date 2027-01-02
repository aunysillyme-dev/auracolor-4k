// On a Linux VM with Playwright Core, Chromium and a working Chromium sandbox.
// node parity-test.cjs http://localhost:8787
// PARITY_STATIC=1 skips the signed-out session check for static previews.
'use strict'
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const origin=new URL(process.argv[2] || 'http://localhost:8787/')
assert(['127.0.0.1','localhost','auracolor.aunysillyme.dev'].includes(origin.hostname))
const errors=[], uploads=[], scenes=[], issues=[]
const log=(event,details={})=>console.log(JSON.stringify({event,...details}))
let browser,p,step
const stage=name=>{step=name;log('check',{step})}
const el=s=>p.locator(s)
const click=s=>el(s).click()
const visible=s=>el(s).waitFor({state:'visible'})
const val=s=>el(s).inputValue()
const txt=s=>el(s).textContent()
const pressed=async (s,v=true)=>assert.equal(await el(s).getAttribute('aria-pressed'),String(v),s)
const shot=async name=>{await p.screenshot({path:'parity-'+name+'.png',fullPage:true,animations:'disabled'});log('screenshot',{name})}
const settled=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const ready=async name=>{
  await p.waitForFunction(name=>!document.querySelector('#save').disabled && document.querySelector('#loading').hidden && document.querySelector('#name').textContent===name,name)
  assert.equal(await el('#notice[role=alert]').isVisible(),false,await txt('#notice'))
}
async function open(mobile=false){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
  p=await context.newPage()
  p.setDefaultTimeout(18000)
  p.on('pageerror',err=>errors.push(err.stack))
  p.on('request',req=>{if(req.method()!=='GET' && req.method()!=='HEAD')uploads.push([req.method(),new URL(req.url()).pathname])})
  p.on('console',msg=>{if(msg.type()==='error')log('console-error',{message:msg.text().slice(0,250)})})
  const page=await p.goto(origin.href,{waitUntil:'load',timeout:60000})
  assert.equal(page.status(),200)
  assert.match(await p.title(),/AuraColor/i)
  assert.match(await el('.brand').evaluate(n=>[n.textContent,n.getAttribute('aria-label'),n.querySelector('img')?.alt].join(' ')),/AuraColor/i)
  await visible('#demoChoices button:first-child')
  await p.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())))
  await settled()
}
async function slider(s,x){
  await el(s).evaluate((n,x)=>{n.value=x;n.dispatchEvent(new Event('input',{bubbles:true}))},x)
  await settled()
  await p.waitForFunction(()=>typeof sliderPreview==='undefined'||!sliderPreview.pending)
  assert.equal(await val(s),String(x),s)
}
async function drag(s,x){
  await el(s).scrollIntoViewIfNeeded()
  const box=await el(s).boundingBox()
  const at=f=>p.mouse.move(box.x+box.width*f,box.y+box.height*.51,{steps:4})
  await at(.47);await p.mouse.down();await at(x);await p.mouse.up()
}
async function layout(name){
  await settled()
  const check=await p.evaluate(()=>{
    const outside=[...document.querySelectorAll('.top button,.brand,.compare button,#demo,#choose,#startOver')].filter(n=>{
      const b=n.getBoundingClientRect()
      return b.width && (b.left < -1 || b.right>innerWidth+1)
    }).map(n=>n.id || n.className || n.innerText)
    return {width:innerWidth,doc:document.documentElement.scrollWidth,outside}
  })
  log('layout',{name,...check})
  if(check.doc>check.width+1 || check.outside.length)issues.push({name,...check})
}
const fingerprint=async id=>el(id).evaluate(n=>{
  const c=document.createElement('canvas');c.width=128;c.height=100
  const g=c.getContext('2d');g.drawImage(n,0,0,c.width,c.height)
  const d=g.getImageData(0,0,c.width,c.height).data
  let sum=0;for(const byte of d)sum=(Math.imul(sum,31)+byte)>>>0
  return sum
})
async function main(){
  browser=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.CHROMIUM || '/usr/bin/chromium'})
  stage('desktop')
  await open();await shot('home');await layout('desktop-home')
  await click('#help');await visible('#guide[open]');await visible('#guide a[href*="scene-licenses"]');await click('#closeHelp')
  if(process.env.PARITY_STATIC!=='1'){
    stage('signed-out projects')
    await click('#projectsButton');await visible('#projectsDialog[open]')
    await visible('#signIn');await visible('#register');await click('#closeProjects')
  }
  stage('preview carousel')
  await drag('#split',.27);assert(Math.abs(Number(await val('#split'))-27)<2)
  const thumbnails=el('#demoChoices button')
  const gallery=['coast','midnight','sorbet','alpine','arcade','dog','market','studio','diner','snow']
  assert.equal(await thumbnails.count(),gallery.length)
  assert.equal(await txt('#sample .finish'),'Quality 4K')
  const names=new Set()
  for(let step=1;step<=gallery.length;step++){
    const i=step%gallery.length,key=gallery[i]
    await thumbnails.nth(i).click()
    await p.waitForFunction(i=>document.querySelectorAll('#demoChoices button')[i].getAttribute('aria-pressed')==='true' && !document.querySelector('#sample').hasAttribute('aria-busy'),i)
    const pair=await p.evaluate(()=>['portrait','corrected'].map(id=>{
      const im=document.getElementById(id)
      return im.complete&&im.naturalWidth?new URL(im.src).pathname:''
    }))
    const input=key==='dog'||key==='market'?key+'.webp':key+'-before.webp'
    assert.deepEqual(pair,['/'+input,'/quality-v2/'+key+'.jpg'])
    names.add(await txt('#demoName'))
  }
  assert.equal(names.size,gallery.length)
  stage('open all ten demos')
  await click('#demo');await ready('Coastal light');await visible('#editor')
  assert.equal(await el('#strip .thumb').count(),10)
  await shot('editor');await layout('desktop-editor')
  assert.notEqual(await fingerprint('#before'),await fingerprint('#after'))
  assert.notEqual(await fingerprint('#hist'),0)
  for(const id of ['aText','bText'])assert.match(await txt('#'+id),/^#[a-f0-9]{6}$/i)
  stage('compare and baselines')
  for(const mode of ['wipe','after','pair']){
    const selector='button[data-mode="'+mode+'"]'
    await click(selector);await pressed(selector)
    assert.equal(await el('#stage').getAttribute('data-view'),mode)
    if(mode==='wipe'){await drag('#pair',.68);assert(Math.abs(Number(await val('#divider'))-68)<2)}
    if(mode==='after')assert.equal(await el('#before').isVisible(),false)
  }
  await click('#adaptive');await click('#firstRef');assert.equal(await txt('#oldTag'),'First pass')
  await click('#natural');assert.equal(await txt('#oldTag'),'Adaptive')
  await click('[data-baseline=original]');await click('#pop');await pressed('#pop')
  await click('#compareColor');assert.equal(await txt('#oldTag'),'Color only')
  assert.notEqual(await fingerprint('#before'),await fingerprint('#after'))
  await click('#clearDetail');assert(await el('#compareColor').isDisabled())
  await pressed('[data-baseline=original]')
  stage('manual adjustments')
  const controls={cast:74,blacks:124,light:15,saturation:-34,warm:61,sharp:68,depth:49}
  for(const [key,x] of Object.entries(controls))await slider('#'+key,x)
  await pressed('#warmAuto',false);await click('#warmAuto');await pressed('#warmAuto')
  await slider('#warm',61)
  const changed=await fingerprint('#after')
  const thumbs=el('#strip .thumb')
  for(let i=1;i<=10;i++){
    const choice=thumbs.nth(i%10),name=await choice.getAttribute('title')
    stage('scene '+name)
    await choice.click();await ready(name)
    if(i===1)assert.equal(await val('#cast'),'100')
    if(i===10){
      for(const [key,x] of Object.entries(controls))assert.equal(await val('#'+key),String(x))
      assert.equal(await fingerprint('#after'),changed)
      await click('#reset');assert.equal(await val('#sharp'),'0');assert.equal(await val('#cast'),'100')
      await pressed('#warmAuto')
    }
    const natural=await fingerprint('#after')
    await click('#scene')
    await visible('#lightChoice');await ready(name);await pressed('#scene')
    const status=await txt('#sceneStatus')
    assert.match(status,/Detected|relative depth/i)
    const diff=natural!==await fingerprint('#after')
    log('scene',{name,diff,status});scenes.push({name,diff})
    if(i===1){
      await click('#firstRef');assert.equal(await txt('#oldTag'),'Natural')
      await click('#preserveLighting');assert.equal(await el('#preserveLighting').isChecked(),false)
      await click('#preserveLighting');await click('[data-baseline=original]')
    }
  }
  assert.equal(new Set(scenes.map(x=>x.name)).size,10)
  assert(scenes.some(x=>x.diff),'Scene mode had no effect')
  stage('upload and sample')
  const image=await p.evaluate(()=>{
    const c=document.createElement('canvas');c.width=240;c.height=180
    const g=c.getContext('2d')
    g.fillStyle='rgb(24,22,20)';g.fillRect(0,0,120,180)
    g.fillStyle='rgb(211,190,170)';g.fillRect(120,0,120,180)
    g.clearRect(0,0,10,10)
    return c.toDataURL().split(',')[1]
  })
  const file={name:'test-chart.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')}
  await el('#file').setInputFiles([file,{...file,name:'chart-2.png'}])
  await ready('test-chart.png');assert.equal(await thumbs.count(),12)
  await click('#scene');await visible('#runScene');assert(await el('#save').isDisabled())
  await click('#natural');await ready('test-chart.png')
  for(const [id,f] of [['neutral',.75],['black',.25]]){
    await click('#'+id);await pressed('#'+id)
    const box=await el('#before').boundingBox()
    await el('#before').click({position:{x:box.width*f,y:box.height*.50}})
    await pressed('#'+id,false);assert.equal(await txt('#mode'),'Custom reference')
  }
  assert.match(await txt('#advice'),/Manual black point/i)
  await slider('#saturation',-100)
  stage('download PNG')
  const [download]=await Promise.all([p.waitForEvent('download'),click('#save')])
  assert.match(download.suggestedFilename(),/\.png$/i)
  const data=require('node:fs').readFileSync(await download.path())
  assert.equal(data.subarray(1,4).toString(),'PNG')
  assert.equal(data.readUInt32BE(16),240);assert.equal(data.readUInt32BE(20),180)
  const pixels=await p.evaluate(async base64=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:'image/png'}))
    const ctx=new OffscreenCanvas(image.width,image.height).getContext('2d')
    ctx.drawImage(image,0,0)
    return [0,180].map(x=>Array.from(ctx.getImageData(x,x?90:0,1,1).data))
  },data.toString('base64'))
  assert.equal(pixels[0][3],0);assert.equal(pixels[1][3],255)
  assert.equal(new Set(pixels[1].slice(0,3)).size,1)
  await click('#reset');assert.equal(await txt('#mode'),'Auto correction')
  await click('#startOver');await visible('#home');assert.equal(await thumbs.count(),0)
  await p.context().close()
  stage('mobile')
  await open(true);await shot('mobile-home');await layout('mobile-home')
  await click('#demo');await ready('Coastal light')
  await pressed('button[data-mode=wipe]');await shot('mobile-editor');await layout('mobile-editor')
  stage('mobile pre-rendered demo')
  await click('#export4k')
  await visible('#demoDownload')
  assert(await el('#render').isHidden())
  assert(await el('#exportDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  await shot('mobile-demo')
  await click('#closeExport')
  stage('mobile Turbo and grade controls')
  await el('#file').setInputFiles(file)
  await ready('test-chart.png')
  await click('#export4k')
  await p.selectOption('#engineMode','turbo')
  await slider('#gradeStrength',42)
  assert.equal(await txt('#gradeAmount'),'42%')
  await shot('mobile-turbo')
  await el('#keepGrade').tap()
  assert(await el('#gradeStrength').isDisabled())
  assert.equal(await txt('#gradeAmount'),'Off')
  await el('#keepGrade').tap()
  assert.equal(await val('#gradeStrength'),'42')
  assert(await el('#gradeStrength').isEnabled())
  assert(await el('#exportDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  await click('#closeExport')
  for(const width of [360,375,412,768,900,1024]){
    await p.setViewportSize({width,height:844});await layout('editor-'+width)
  }
  assert.deepEqual(errors,[]);assert.deepEqual(uploads,[]);assert.deepEqual(issues,[])
  log('pass',{previews:names.size,scenes:scenes.length,projects:process.env.PARITY_STATIC==='1'?'skipped':'signed-out',png:'240x180',uploads,errors,issues})
}
main().catch(async err=>{
  process.exitCode=1
  let state
  if(p&&!p.isClosed()){
    await shot('failure').catch(()=>{})
    state=await p.evaluate(()=>Object.fromEntries(['name','notice','sceneStatus','cloudStatus'].map(id=>[id,document.getElementById(id)?.textContent]))).catch(()=>{})
  }
  log('fail',{step,reason:err.stack,state,errors,issues,uploads})
}).finally(async()=>{await browser?.close()})
