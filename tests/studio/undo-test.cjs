// On a VM: node tests/studio/undo-test.cjs http://127.0.0.1:8542/
'use strict'
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const target=new URL(process.argv[2])
assert(target.href===target.origin+'/' && (target.origin==='https://auracolor.aunysillyme.dev' ||
  (['localhost','127.0.0.1','[::1]'].includes(target.hostname)&&/^https?:$/.test(target.protocol))))

// Hash either the full editor output or the decoded bytes from the actual local download.
async function pixels(png){
  let c=document.getElementById('after')
  if(png){
    const bytes=Uint8Array.from(atob(png),c=>c.charCodeAt(0))
    const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
    c=new OffscreenCanvas(image.width,image.height)
    c.getContext('2d').drawImage(image,0,0)
    image.close()
  }
  const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  const hash=await crypto.subtle.digest('SHA-256',d)
  return [c.width,c.height,...new Uint8Array(hash)].join(',')
}

async function run(browser,mobile){
  const tag=mobile?'phone':'desktop',errors=[]
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:920},
    isMobile:mobile,hasTouch:mobile,acceptDownloads:true,serviceWorkers:'allow'})
  try{
    const safe=req=>{
      const u=new URL(req.url())
      return ['GET','HEAD'].includes(req.method())&&(['blob:','data:'].includes(u.protocol)||
        (u.origin===target.origin&&(!u.pathname.startsWith('/api/')||u.pathname==='/api/session')))
    }
    ctx.on('request',req=>{if(!safe(req))errors.push(req.method()+' '+new URL(req.url()).pathname)})
    await ctx.route('**/*',r=>safe(r.request())?r.continue():r.abort())
    const p=await ctx.newPage(),el=id=>p.locator('#'+id)
    p.on('pageerror',e=>errors.push(e.stack))
    p.setDefaultTimeout(40000)
    const click=id=>mobile?el(id).tap():el(id).click()
    const ready=name=>p.waitForFunction(name=>document.getElementById('name').textContent===name &&
      !document.getElementById('save').disabled && document.getElementById('loading').hidden,name)
    const frame=async()=>{
      await p.waitForFunction(()=>!scheduled&&!sliderPreview.pending&&!document.getElementById('dragPreview'))
      return p.evaluate(pixels)
    }
    const history=async(undo,redo)=>{
      assert.equal(await el('undo').isEnabled(),undo,'Undo availability')
      assert.equal(await el('redo').isEnabled(),redo,'Redo availability')
    }
    const roundTrip=async(previous,next)=>{
      await click('undo');assert.equal(await frame(),previous,'undo pixels')
      await click('redo');assert.equal(await frame(),next,'redo pixels')
    }
    assert.equal((await p.goto(target.href,{waitUntil:'load'})).status(),200)
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000})
    assert(!(await p.evaluate(async()=> (await Promise.all((await caches.keys()).map(async key=>
      (await (await caches.open(key)).keys()).some(r=>r.url.includes('/quality-v2/4k/'))))).some(Boolean))),
      '4K downloads must stay out of the offline shell')
    await ctx.setOffline(true)
    assert((await p.reload({waitUntil:'load'})).fromServiceWorker())
    await click('demo');await ready('Coastal light')
    await history(false,false)
    const initial=await frame()
    await click('pop')
    const pop=await frame()
    assert.notEqual(pop,initial)
    await history(true,false)
    await el('undo').scrollIntoViewIfNeeded()
    const layout=await p.evaluate(()=>{
      const rects=['undo','redo'].map(id=>document.getElementById(id).getBoundingClientRect())
      return document.documentElement.scrollWidth<=innerWidth+1 && rects.every(r=>
        r.width>0 && r.height>0 && r.left>=-1 && r.right<=innerWidth+1 && r.bottom>0 && r.top<innerHeight)
    })
    assert(layout,tag+' toolbar overflow')
    await p.screenshot({path:'undo-'+tag+'.png',animations:'disabled'})
    await roundTrip(initial,pop)
    await click('undo');await history(false,true)
    if(!mobile){
      await click('export4k')
      assert(await el('demoOffline').isVisible() && await el('render').isHidden())
      assert(await el('local4k').isEnabled())
      await p.keyboard.press('Control+Shift+z')
      await click('closeExport')
      await history(false,true)
      const slider=el('saturation')
      await slider.evaluate(s=>{
        for(const value of [22,0]){s.value=value;s.dispatchEvent(new Event('input'))}
        s.dispatchEvent(new Event('change'))
      })
      await history(false,true)
      await slider.scrollIntoViewIfNeeded()
      const r=await slider.boundingBox()
      await p.mouse.move(r.x+r.width*.5,r.y+r.height/2)
      await p.mouse.down()
      await p.mouse.move(r.x+r.width*.24,r.y+r.height/2,{steps:14})
      await p.mouse.up()
      const amount=await slider.inputValue()
      assert(Number(amount)<-20)
      await history(true,false)
      const dragged=await frame()
      assert.notEqual(dragged,initial)
      // The undo and native save must happen in one task, before any preview worker reply.
      const [download]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>{
        document.getElementById('undo').click()
        document.getElementById('save').click()
      })])
      try{
        assert.match(download.suggestedFilename(),/\.png$/i)
        assert.equal(await p.evaluate(pixels,fs.readFileSync(await download.path()).toString('base64')),initial,'PNG after undo')
      }finally{await download.delete()}
      await history(false,true)
      assert.equal(await slider.inputValue(),'0')
      assert.equal(await frame(),initial)
      await click('redo');assert.equal(await frame(),dragged)
      for(const modifier of ['Control','Meta']){
        await p.keyboard.press(modifier+'+z');assert.equal(await frame(),initial,modifier+' undo')
        await p.keyboard.press(modifier+'+Shift+z');assert.equal(await frame(),dragged,modifier+' redo')
      }
      await click('reset');assert.equal(await frame(),initial)
      await roundTrip(dragged,initial)
      await click('undo');await history(true,true)
      const thumbs=p.locator('#strip .thumb')
      await thumbs.nth(1).click();await ready('Midnight window')
      await history(false,false)
      const second=await frame()
      await click('pop');const secondPop=await frame()
      assert.notEqual(secondPop,second)
      await thumbs.first().click();await ready('Coastal light')
      await history(true,true)
      assert.equal(await frame(),dragged)
      await click('adaptive');await history(true,false)
      const adapted=await frame()
      assert.notEqual(adapted,dragged)
      await roundTrip(dragged,adapted)
      assert.equal(await el('adaptive').getAttribute('aria-pressed'),'true')
      await thumbs.nth(1).click();await ready('Midnight window')
      assert.equal(await frame(),secondPop)
      await click('undo');await history(false,true);assert.equal(await frame(),second)
      const chart=await p.evaluate(()=>{
        const c=document.createElement('canvas');c.width=240;c.height=180
        const g=c.getContext('2d')
        g.fillStyle='#181614';g.fillRect(0,0,120,180)
        g.fillStyle='#d3beaa';g.fillRect(120,0,120,180)
        return c.toDataURL().split(',')[1]
      })
      await el('file').setInputFiles({name:'chart.png',mimeType:'image/png',buffer:Buffer.from(chart,'base64')})
      await ready('chart.png');await history(false,false)
      for(const [id,x] of [['neutral',.75],['black',.25]]){
        const prior=await frame()
        await click(id)
        const box=await el('before').boundingBox()
        await el('before').click({position:{x:box.width*x,y:box.height/2}})
        assert.equal(await el('mode').textContent(),'Custom reference')
        await roundTrip(prior,await frame())
        assert.equal(await el('mode').textContent(),'Custom reference')
      }
      await click('undo');await click('undo');await history(false,true)
      assert.equal(await el('mode').textContent(),'Auto correction')
      await click('scene')
      assert(await el('save').isDisabled())
      await click('undo')
      assert(await el('save').isEnabled())
      await click('redo')
      assert(await el('runScene').isVisible())
      await click('undo')
      const steps=await p.evaluate(()=>{
        const s=document.getElementById('saturation')
        for(let i=1;i<=55;i++){
          s.value=i;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))
        }
        let steps=0
        while(!document.getElementById('undo').disabled && steps<60){
          document.getElementById('undo').click()
          steps++
        }
        return [steps,s.value]
      })
      assert.deepEqual(steps,[50,'5'])
      console.log('PASS drag as one edit, exact PNG, both keyboard shortcuts, reset, branch, method, samples and independent images')
    }
    assert.deepEqual(errors,[])
    console.log('PASS',tag,'offline reload, toolbar layout, Pop pixels, no uploads or renders')
  }finally{await ctx.close()}
}
;(async()=>{
  const browser=await chromium.launch({chromiumSandbox:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
  try{await run(browser,false);await run(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
