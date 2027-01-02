// VM only. node tests/studio/demo-static.cjs http://127.0.0.1:8542/
'use strict'
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const sha=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex')
const approved=require('../../studio/media.json')
const target=new URL(process.argv[2]||'http://127.0.0.1:8542/')
assert(target.href===target.origin+'/' && (target.origin==='https://auracolor.aunysillyme.dev' ||
  ['localhost','127.0.0.1','[::1]'].includes(target.hostname) && /^https?:$/.test(target.protocol)))
const keys='coast midnight sorbet alpine arcade dog market studio diner snow'.split(' ')

async function check(browser){
  const ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'})
  try{
    const errors=[]
    let demo=true, downloading=false, project=false
    await ctx.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url()),path=url.pathname
      if(project && url.origin===target.origin && req.method()==='GET'){
        if(path==='/api/session')return route.fulfill({json:{signedIn:true}})
        if(path==='/api/projects')return route.fulfill({json:{projects:[
          {id:'example',name:'Saved example',settings:{light:14},bytes:123,createdAt:0}
        ]}})
        if(path==='/api/projects/example/image')return route.fulfill({path:require('node:path').join(__dirname,'../../dist/studio/midnight.webp'),contentType:'image/webp'})
      }
      if(!['GET','HEAD'].includes(req.method()) ||
         (!['blob:','data:'].includes(url.protocol)&&url.origin!==target.origin) ||
         (path.startsWith('/api/')&&path!=='/api/session')){
        errors.push(req.method()+' '+path)
        return route.abort()
      }
      if(path.startsWith('/quality-v2/4k/')&&!downloading)errors.push('Unrequested full-resolution download')
      if(path==='/api/session')return route.fulfill({json:{signedIn:false}})
      if(path==='/availability.json'){
        if(demo)errors.push('Demo requested availability')
        return route.fulfill({json:{available:true}})
      }
      return route.continue()
    })
    const p=await ctx.newPage(),el=id=>p.locator('#'+id),click=id=>el(id).click()
    p.setDefaultTimeout(30000)
    p.on('pageerror',e=>errors.push(e.message))
    const ready=name=>p.waitForFunction(name=>document.getElementById('name').textContent===name &&
      !document.getElementById('save').disabled && document.getElementById('loading').hidden,name)
    async function result(key){
      const link=p.locator('#demoResult:is(a[href]),#demoResult a[href]')
      assert(await el('demoResult').isVisible(),key)
      assert(await link.isVisible(),key)
      assert.equal(await link.evaluate(a=>a.href),target.origin+'/quality-v2/4k/'+key+'.png')
      for(const id of ['render','engineMode'])assert(await el(id).isHidden(),key+' '+id)
      assert(await el('local4k').isVisible()&&await el('local4k').isEnabled(),key)
      assert.deepEqual(errors,[])
    }
    async function forceClick(){
      // dispatchEvent exercises the handler even when the hidden button is disabled.
      await el('render').dispatchEvent('click')
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      await result('midnight')
    }
    await p.goto(target.href)
    await click('demo');await ready('Coastal light')
    assert.equal(await p.locator('#strip .thumb').count(),keys.length)
    for(const key of keys){
      const item=p.locator('#strip .thumb').filter({has:p.locator('img[src$="'+key+'-thumb.webp"]')})
      await item.click();await ready(await item.getAttribute('title'))
      await click('export4k');await result(key)
      if(key==='midnight'){
        await p.screenshot({path:'demo-export.png'})
        downloading=true
        const [saved]=await Promise.all([p.waitForEvent('download'),click('demoDownload')])
        try{
          const png=fs.readFileSync(await saved.path())
          assert.equal(approved['quality-v2/4k/midnight.png'],sha(png))
          assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[3840,3840])
          console.log('PASS full Quality PNG download matches pinned file')
        }finally{downloading=false;await saved.delete()}
        await forceClick()
        await click('closeExport');await click('pop')
        assert.equal(await el('pop').getAttribute('aria-pressed'),'true')
        await click('export4k');await forceClick()
        for(const offline of [true,false]){
          await ctx.setOffline(offline)
          await p.waitForFunction(off=>navigator.onLine===!off,offline)
          await forceClick()
        }
      }
      await click('closeExport')
    }
    assert.deepEqual(errors,[])
    console.log('PASS 10 static Quality links, local 4K available, edited demo and reconnect, no availability probes or renders')
    project=true
    await click('projectsButton')
    await p.locator('#savedList button').first().click()
    await ready('Saved example')
    await click('export4k');await result('midnight');await click('closeExport')
    console.log('PASS reopened project with demo bytes stays local')
    // File name and editor id both collide with the genuine Midnight window demo.
    const data=await p.evaluate(()=>{
      const c=document.createElement('canvas');c.width=960;c.height=96
      const g=c.getContext('2d');g.fillStyle='#a69170';g.fillRect(0,0,c.width,c.height)
      return c.toDataURL('image/webp').split(',')[1]
    })
    demo=false
    await el('file').setInputFiles({name:'midnight.webp',mimeType:'image/webp',buffer:Buffer.from(data,'base64')})
    await ready('midnight.webp');await click('export4k')
    await p.waitForSelector('#render:enabled:visible')
    assert(await el('engineMode').isVisible()&&await el('engineMode').isEnabled())
    assert(await el('demoResult').isHidden())
    assert.deepEqual(errors,[])
    console.log('PASS same-name synthetic upload has ordinary controls, no POSTs')
  }finally{await ctx.close()}
}
;(async()=>{
  const browser=await chromium.launch({chromiumSandbox:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
