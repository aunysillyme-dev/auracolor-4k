const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({chromiumSandbox:true,executablePath:'/usr/bin/chromium'})
 const ctx=await browser.newContext()
 const page=await ctx.newPage()
 let posts=0,modelParts=0
 const shapeWarnings=[]
 page.on('request',req=>{if(req.method()==='POST')posts++;if(req.url().includes('/scene-models/'))modelParts++})
 page.on('console',msg=>{
   if(/VerifyOutputSizes|Expected shape .*actual shape/i.test(msg.text()))shapeWarnings.push(msg.text())
   if(msg.type()==='error')console.log('error',msg.text().slice(0,240))
 })
 const target=process.argv[2]==='live'?'https://auracolor.aunysillyme.dev/':'http://localhost:8787/'
 const scene=async()=>{
  await page.locator('#file').setInputFiles({name:'test.webp',mimeType:'image/webp',buffer:require('fs').readFileSync('dist/studio/coast.webp')})
  await page.waitForSelector('#save:enabled')
  await page.click('#scene')
  await page.click('#runScene')
  await page.waitForFunction(()=>!document.getElementById('lightChoice').hidden||!document.getElementById('notice').hidden,null,{timeout:150000})
  console.log(await page.textContent('#notice'),await page.textContent('#sceneStatus'))
  assert(await page.isVisible('#lightChoice'))
  assert(await page.isEnabled('#save'))
  assert.deepEqual(shapeWarnings,[],'Unexpected ONNX output shape warning')
 }
 try {
  await page.goto(target)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  assert.equal(modelParts,0)
  await scene()
  const parts=await page.evaluate(async()=> (await Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).filter(r=>r.url.includes('/scene-models/')).length))).reduce((a,b)=>a+b,0))
  console.log('Cached public model parts',parts)
  assert.equal(parts,14)
  await ctx.setOffline(true);await page.reload()
  await scene()
  assert.equal(posts,0);console.log('PASS unrecognized upload, on-device scene analysis online and offline')
 }finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
