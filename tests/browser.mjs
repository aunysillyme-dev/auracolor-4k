import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFile, mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'

const tmp=await mkdtemp(resolve(tmpdir(),'auracolor-'))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',chromiumSandbox:true})
try {
  const page=await browser.newPage({viewport:{width:1360,height:900},offline:true,acceptDownloads:true})
  const errors=[],external=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('request',r=>{ if(!/^(file|data|blob):/.test(r.url())) external.push(r.url()) })
  page.setDefaultTimeout(6000)
  const t=performance.now()
  await page.goto(pathToFileURL(resolve('dist/AuraColor-4K-Community.html')).href)
  await page.waitForSelector('#save:enabled')
  const ms=Math.round(performance.now()-t)
  const session=await page.context().newCDPSession(page)
  const heap=await session.send('Runtime.getHeapUsage')
  console.log('Ready',ms,'ms. Idle JS heap',heap.usedSize,'bytes.')
  assert(ms<2000)
  assert(heap.usedSize<64*1024**2)
  for (const width of [1360,1024,768,390,320]) {
    await page.setViewportSize({width,height:width<800?850:900})
    await page.waitForTimeout(60)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width)
    if(process.env.PREVIEW && [1360,390].includes(width)) await page.screenshot({path:'preview-'+width+'.jpg',fullPage:true,quality:91})
  }
  await page.setViewportSize({width:1360,height:900})
  const click=s=>page.locator(s).click()
  const text=s=>page.locator(s).innerText()
  await click('#info')
  assert.match(await text('#about'),/AuraLume/)
  await click('#close')
  await page.locator('#split').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#split').inputValue(),'49')
  await click('[data-view=edited]')
  assert(await page.locator('#split').isHidden())
  await click('[data-view=wipe]')
  const data=await page.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=160;c.height=90
    const ctx=c.getContext('2d')
    ctx.fillStyle='rgb(172,148,115)';ctx.fillRect(0,0,80,90)
    ctx.fillStyle='rgb(16,15,14)';ctx.fillRect(80,0,72,90)
    return c.toDataURL().split(',')[1]
  })
  const load=(name,mimeType,buffer)=>page.locator('#file').setInputFiles({name,mimeType,buffer})
  await load('sample.png','image/png',Buffer.from(data,'base64'))
  await page.getByText('sample.png',{exact:true}).waitFor()
  await page.waitForTimeout(80)
  const r=await page.locator('#photo').boundingBox()
  const pick=x=>page.mouse.click(r.x+r.width*x,r.y+r.height*.5)
  await click('#neutral');await pick(.25)
  assert.match(await text('#references'),/Neutral/)
  await click('#black');await pick(.75)
  assert.match(await text('#references'),/Black point/)
  await click('#reset')
  await page.locator('#temperature').fill('26')
  await page.locator('#plugin').selectOption('monochrome')
  await page.waitForTimeout(100)
  const pixel=await page.evaluate(()=>[...document.querySelector('#after').getContext('2d').getImageData(0,0,1,1).data])
  assert.equal(pixel[0],pixel[1]);assert.equal(pixel[1],pixel[2]);assert.equal(pixel[3],255)
  for(const [mode,w,h] of [['native',160,90],['4k',3840,2160]]) {
    await page.selectOption('#size',mode)
    const download=page.waitForEvent('download')
    await click('#save')
    const d=await download
    const target=resolve(tmp,mode+'.png')
    await d.saveAs(target)
    const bytes=await readFile(target)
    assert.equal(bytes.readUInt32BE(16),w);assert.equal(bytes.readUInt32BE(20),h)
    const decoded=await page.evaluate(async url=>{
      const img=new Image();img.src=url;await img.decode()
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0)
      return [[...ctx.getImageData(2,2,1,1).data],ctx.getImageData(c.width-1,0,1,1).data[3]]
    },'data:image/png;base64,'+bytes.toString('base64'))
    assert.deepEqual(decoded,[pixel,0])
    console.log('Verified PNG',w,h,'including RGB and transparency.')
  }
  const large=await page.evaluate(()=>{
    const c=document.createElement("canvas")
    c.width=16385;c.height=2
    return c.toDataURL().split(",")[1]
  })
  await load("too-wide.png","image/png",Buffer.from(large,"base64"))
  await page.getByText("Choose an image up to 16 MP and 16,384 pixels per side.").waitFor()
  assert.equal(await text("#name"),"sample.png")
  assert.match(errors.pop(),/16 MP/)

  await load('readme.txt','text/plain',Buffer.from('invalid'))
  await page.getByText('Choose a JPG, PNG or WebP image.').waitFor()
  assert.equal(await text('#name'),'sample.png')
  await click('#sample')
  await page.getByText('Stillwater',{exact:true}).waitFor()
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log('Offline workflow passed.')
} finally {
  await browser.close()
  await rm(tmp,{recursive:true,force:true})
}
