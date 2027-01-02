// Run with the same sandboxed Chromium on a VM for both builds.
// node tests/studio/slider-export-test.cjs http://localhost:8787/ record baseline.json [coast,studio]
// node tests/studio/slider-export-test.cjs http://localhost:8787/ verify baseline.json [coast,studio]
'use strict'
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const [url,mode,file,...subset]=process.argv.slice(2)
// Repeat verification with SETTLED=1 to exercise the worker result without a forced flush.
const settled=process.env.SETTLED==='1'
const target=new URL(url)
assert(['http:','https:'].includes(target.protocol))
assert(['127.0.0.1','localhost','[::1]'].includes(target.hostname) ||
  target.origin==='https://auracolor.aunysillyme.dev')
assert(['record','verify'].includes(mode) && file,'Expected URL record|verify baseline.json [demo,...]')
const settings={blacks:78,sharp:43,depth:29,saturation:-17}
const reference=mode==='record'?{settings,demos:{}}:JSON.parse(fs.readFileSync(file,'utf8'))
assert.deepEqual(reference.settings,settings)
const errors=[]

async function decode(download,decoder){
  try{
    assert.match(download.suggestedFilename(),/\.png$/i)
    await decoder.setInputFiles(await download.path())
    return await decoder.evaluate(async input=>{
      const file=input.files[0]
      input.value=''
      const header=new Uint8Array(await file.slice(0,8).arrayBuffer())
      if(header.join()!=='137,80,78,71,13,10,26,10')throw Error('Expected a PNG download')
      const image=await createImageBitmap(file,{colorSpaceConversion:'none'})
      const {width,height}=image
      const canvas=new OffscreenCanvas(width,height)
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(image,0,0)
      image.close()
      const pixels=ctx.getImageData(0,0,width,height).data
      canvas.width=canvas.height=1
      const hash=await crypto.subtle.digest('SHA-256',pixels)
      return {width,height,sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
    })
  }finally{await download.delete()}
}

async function exportPNG(page,decoder,kind){
  // Force a visibly different intermediate edit before each save. Give a
  // preview frame a chance to start, then save without waiting for change.
  await page.evaluate(async ()=>{
    const slider=document.getElementById('saturation')
    slider.value=39
    slider.dispatchEvent(new Event('input',{bubbles:true}))
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  })
  const [download]=await Promise.all([
    page.waitForEvent('download',{timeout:60000}),
    page.evaluate(async ({settings,kind,settled})=>{
      const el=id=>document.getElementById(id)
      const set=(id,value)=>{
        const slider=el(id)
        slider.value=value
        if(+slider.value!==value)throw Error('Unexpected range for '+id)
        slider.dispatchEvent(new Event('input',{bubbles:true}))
      }
      for(const [id,value] of Object.entries(settings))set(id,value)
      for(const value of [28,7,-3,settings.saturation])set('saturation',value)
      if(settled){
        if(!sliderPreview.pending)throw Error('Missing async preview')
        while(sliderPreview.pending)await new Promise(r=>requestAnimationFrame(r))
        if(document.querySelector('#dragPreview'))throw Error('Draft leaked past settle')
      }
      // Otherwise final input and export occur in the same JS task.
      if(kind==='native')el('save').click()
      else{
        el('export4k').click()
        if(!el('exportDialog').open)throw Error('4K dialog did not open')
        el('local4k').click()
      }
    },{settings,kind,settled})
  ])
  const result=await decode(download,decoder)
  if(kind==='standard4k')await page.locator('#closeExport').click()
  return result
}

async function run(browser){
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true,serviceWorkers:'block'})
  await context.route('**/*',route=>{
    const req=route.request()
    if(['GET','HEAD'].includes(req.method()))return route.continue()
    errors.push('Blocked '+req.method()+' '+new URL(req.url()).pathname)
    return route.abort()
  })
  // Decode the actual download in a separate, empty secure document. No
  // source files or generated images are submitted to the studio or server.
  const reader=await context.newPage()
  const blank=new URL('/__local_png_reader__',target).href
  await reader.route(blank,r=>r.fulfill({contentType:'text/html',body:'<input type=file>'}))
  await reader.goto(blank)
  const decoder=reader.locator('input')
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.stack||String(e)))
  page.on('console',msg=>{
    if(msg.text().includes('Using synchronous image previews.'))errors.push(msg.text())
  })
  await page.goto(target.href,{waitUntil:'load',timeout:60000})
  await page.locator('#demo').click()
  const thumbs=page.locator('#strip .thumb')
  await thumbs.first().waitFor()
  const demos=await thumbs.evaluateAll(nodes=>nodes.map((node,index)=>({
    index,name:node.title,key:new URL(node.querySelector('img').src).pathname.split('/').pop().replace(/-thumb\.webp$/,'')
  })))
  assert.equal(demos.length,10)
  assert.equal(new Set(demos.map(d=>d.key)).size,10)
  const requested=subset.flatMap(s=>s.split(',')).filter(Boolean)
  const matches=(d,id)=>[d.key,d.name,String(d.index+1)].includes(id)
  for(const id of requested)assert(demos.some(d=>matches(d,id)),'Unknown demo '+id)
  const selected=demos.filter(d=>!requested.length||requested.some(id=>matches(d,id)))
  console.log(mode,browser.version(),selected.map(d=>d.key).join(','))
  for(const {index,key,name} of selected){
    if(await thumbs.nth(index).getAttribute('aria-pressed')!=='true')await thumbs.nth(index).click()
    await page.waitForFunction(name=>{
      const el=id=>document.getElementById(id)
      return el('name').textContent===name && el('loading').hidden && !el('save').disabled
    },name)
    const [w,h]=await page.locator('#before').evaluate(c=>[c.width,c.height])
    const longest=Math.max(w,h)
    const fit=n=>longest>=3840?n:Math.max(1,Math.round(n*3840/longest))
    for(const [kind,dims] of [['native',[w,h]],['standard4k',[fit(w),fit(h)]]]){
      const result=await exportPNG(page,decoder,kind)
      assert.deepEqual(errors,[])
      assert.deepEqual([result.width,result.height],dims,key+' '+kind+' dimensions')
      if(mode==='record'){
        reference.demos[key]??={}
        reference.demos[key][kind]=result
        fs.writeFileSync(file+'.tmp',JSON.stringify(reference,null,2)+'\n')
        fs.renameSync(file+'.tmp',file)
      }else assert.deepEqual(result,reference.demos[key]?.[kind],key+' '+kind+' decoded RGBA mismatch')
      console.log(key,kind,dims.join('x'),result.sha256)
    }
  }
  await context.close()
  assert.deepEqual(errors,[])
  console.log('PASS',mode,selected.length*2,settled?'settled':'immediate','local PNG downloads')
}

;(async()=>{
  const browser=await chromium.launch({chromiumSandbox:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
  try{await run(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error,errors);process.exitCode=1})
