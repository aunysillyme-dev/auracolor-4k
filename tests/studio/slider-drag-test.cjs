// Run on an isolated VM against the baseline, then against the candidate.
// Use --preview to require live drafts and compare the settled frame to a synchronous render.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const target=new URL(process.argv[2])
const preview=process.argv.includes('--preview')
assert(['localhost','127.0.0.1'].includes(target.hostname)||target.origin==='https://auracolor.aunysillyme.dev')
const errors=[]
async function run(browser){
  const p=await browser.newPage({viewport:{width:1440,height:940},serviceWorkers:'block'})
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',msg=>{
    if(preview && msg.text().includes('Using synchronous image previews.'))errors.push(msg.text())
  })
  await p.route('**/*',r=>{
    if(['GET','HEAD'].includes(r.request().method()))return r.continue()
    errors.push('Unexpected upload')
    return r.abort()
  })
  await p.goto(target.href,{waitUntil:'load',timeout:60000})
  await p.locator('#demo').click()
  const thumbs=p.locator('#strip .thumb')
  await thumbs.first().waitFor()
  assert.equal(await thumbs.count(),10)
  const settle=()=>p.waitForFunction(()=>!scheduled && (typeof sliderPreview==='undefined'||!sliderPreview.pending) && !document.querySelector('#dragPreview'))
  await p.evaluate(()=>{
    const put=CanvasRenderingContext2D.prototype.putImageData
    CanvasRenderingContext2D.prototype.putImageData=function(...args){
      const value=put.apply(this,args)
      const s=window.dragSample
      if(s && ['after','dragPreview'].includes(this.canvas.id)){
        if(s.first===null)s.first=performance.now()-s.start
        s.draws++
        if(this.canvas.id==='dragPreview')s.drafts++
      }
      return value
    }
    document.addEventListener('input',e=>{
      if(e.target.id!=='blacks')return
      const now=performance.now()
      const s=window.dragSample??={start:now,last:now,draws:0,drafts:0,first:null,gaps:[]}
      if(s.last!==now)s.gaps.push(now-s.last)
      s.last=now
    },true)
  })
  for(let i=0;i<10;i++){
    const name=await thumbs.nth(i).getAttribute('title')
    if(i)await thumbs.nth(i).click()
    await p.waitForFunction(name=>document.querySelector('#name').textContent===name && document.querySelector('#loading').hidden,name)
    await p.locator('#pop').click()
    const slider=p.locator('#blacks')
    await slider.scrollIntoViewIfNeeded()
    const box=await slider.boundingBox()
    const at=(f,steps=1)=>p.mouse.move(box.x+f*box.width,box.y+box.height/2,{steps})
    await at(.21)
    await p.mouse.down()
    await at(.78,10)
    await p.mouse.up()
    await settle()
    const metrics=await p.evaluate(async check=>{
      const s=window.dragSample
      window.dragSample=null
      if(check){
        const digest=async data=>String(new Uint8Array(await crypto.subtle.digest('SHA-256',data)))
        const snap=async()=>[await digest(current.adj),await digest(current.afterHist),
          await digest(result.getContext('2d').getImageData(0,0,current.w,current.h).data)]
        const before=await snap()
        current.baseKey=current.colorKey=current.maps=null
        paint()
        if(String(before)!==String(await snap()))throw Error('Settled render drift')
      }
      const gaps=s.gaps.sort((a,b)=>a-b)
      return {n:gaps.length,medianGapMs:Math.round(gaps[gaps.length>>1]),dragMs:Math.round(s.last-s.start),
        firstDrawMs:Math.round(s.first),draws:s.draws,drafts:s.drafts,width:current.w}
    },preview)
    assert(metrics.n>=5)
    assert(metrics.draws>0)
    if(preview)assert(metrics.drafts>0,name+' showed no intermediate preview')
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({name,...metrics}))
  }
}
;(async()=>{
  const browser=await chromium.launch({chromiumSandbox:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
  try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
