import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFile, mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'

const editor=pathToFileURL(resolve('dist/AuraColor-4K-Community.html')).href
const endpoint='https://auracolor.aunysillyme.dev/api/auralume/v1/render'
const mime='application/vnd.auralume.progress-v1'
const filename='private-picture-742.png'
const width=72,height=48
const graded=[35,126,219,255]
const response=Buffer.concat([Buffer.from([0,50,255]),Buffer.alloc(width*height*4,Buffer.from(graded))])
const cors={
  'access-control-allow-origin':'null',
  'access-control-allow-methods':'POST, OPTIONS',
  'access-control-allow-headers':'accept, content-type, x-width, x-height, x-mode, x-grade-strength, x-keep-grade',
  'access-control-expose-headers':'x-width, x-height, x-auralume-error, x-auralume-reset, retry-after, x-grade-strength, x-keep-grade',
}
const tmp=await mkdtemp(resolve(tmpdir(),'auracolor-'))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',chromiumSandbox:true})
let release
const held=new Promise(resolve=>{release=resolve})
try {
  const page=await browser.newPage({viewport:{width:1360,height:900},offline:true,acceptDownloads:true,timezoneId:'America/Los_Angeles'})
  const context=page.context()
  const errors=[],network=[],posts=[],downloads=[]
  let rejection,releaseDenial,override
  const pendingDenial=new Promise(resolve=>{releaseDenial=resolve})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('download',d=>downloads.push(d.suggestedFilename()))
  context.on('request',r=>{if(!/^(file|data|blob):/.test(r.url())) network.push(r)})
  // Handle all network traffic locally. Chromium can satisfy preflight inside Playwright.
  await context.route('**/*',async route=>{
    const request=route.request()
    const url=request.url()
    if(url===editor || /^(data|blob):/.test(url)) return route.continue()
    if(url!==endpoint) return route.abort()
    if(request.method()==='OPTIONS') return route.fulfill({status:204,headers:cors})
    if(request.method()!=='POST') return route.abort()
    posts.push(request)
    if(posts.length===2) await held
    if(posts.length===4) await pendingDenial
    if(rejection)return route.fulfill({
      status:429,headers:{...cors,'content-type':'text/plain',...rejection},
      body:'<a href="https://example.invalid/">Untrusted link</a>'
    })
    const input=request.headers(), turbo=input['x-mode']==='turbo'
    const echo={}
    for(const key of ['x-keep-grade','x-grade-strength']) if(key in input)echo[key]=input[key]
    const headers={...cors,...(override??echo),'content-type':mime,
      'x-width':String(turbo?3840:width),'x-height':String(turbo?256:height)}
    const body=turbo?Buffer.concat([Buffer.from([255]),Buffer.alloc(3840*256*4,Buffer.from(graded))]):response
    return route.fulfill({status:200,headers,body})
  })

  const status=message=>page.waitForFunction(
    message=>document.querySelector('#engineStatus').textContent.includes(message),message)
  const connection=async online=>{
    const label=online?'Online':'Offline'
    await page.waitForFunction(label=>document.querySelector('#connection').textContent===label,label)
    assert.equal(await page.evaluate(()=>navigator.onLine),online)
    assert.equal(await page.locator('#render').isEnabled(),online)
    assert(await page.locator('#save').isEnabled())
    assert.equal(page.url(),editor)
  }
  const save=async(button,prefix,rgb)=>{
    const [download]=await Promise.all([page.waitForEvent('download'),page.click(button)])
    assert.equal(download.suggestedFilename(),prefix+'-'+width+'x'+height+'.png')
    const file=resolve(tmp,'export-'+downloads.length+'.png')
    await download.saveAs(file)
    const bytes=await readFile(file)
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
    assert.equal(bytes.readUInt32BE(16),width)
    assert.equal(bytes.readUInt32BE(20),height)
    const pixel=await page.evaluate(async url=>{
      const img=new Image()
      img.src=url
      await img.decode()
      const ctx=document.createElement('canvas').getContext('2d')
      ctx.drawImage(img,0,0)
      return [...ctx.getImageData(0,0,1,1).data]
    },'data:image/png;base64,'+bytes.toString('base64'))
    assert.deepEqual(pixel,rgb)
  }

  await page.goto(editor)
  await page.waitForSelector('#save:enabled')
  await connection(false)
  assert(await page.locator('#saveApp').isHidden())
  assert(await page.locator('#demoNote').isVisible())
  assert(await page.locator('#render').isHidden())
  assert(await page.locator('#undo').isDisabled())
  const slider=page.locator('#temperature')
  const box=await slider.boundingBox()
  await page.mouse.move(box.x+box.width*.38,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width*.75,box.y+box.height/2,{steps:12})
  await page.mouse.up()
  const dragged=await slider.inputValue()
  assert(Number(dragged)>20)
  await page.click('#undo')
  assert.equal(await slider.inputValue(),'-24')
  assert(await page.locator('#undo').isDisabled(),'One undo must restore the whole drag')
  await page.keyboard.press('Control+Shift+z')
  assert.equal(await slider.inputValue(),dragged)
  await page.keyboard.press('Meta+z')
  assert.equal(await slider.inputValue(),'-24')
  await page.selectOption('#plugin','monochrome')
  assert(await page.locator('#redo').isDisabled(),'New edits clear the redo branch')
  await page.click('#reset')
  await page.click('#undo')
  assert.equal(await page.inputValue('#plugin'),'monochrome')
  await context.setOffline(false)
  await page.waitForFunction(()=>navigator.onLine)
  await page.locator('#render').dispatchEvent('click')
  assert.equal(network.length,0,'Stillwater never contacts the service')
  await context.setOffline(true)
  await connection(false)
  const source=await page.evaluate(([w,h])=>{
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    const ctx=c.getContext('2d')
    ctx.fillStyle='#646464'
    ctx.fillRect(0,0,w,h)
    return c.toDataURL().split(',')[1]
  },[width,height])
  await page.locator('#file').setInputFiles({name:filename,mimeType:'image/png',buffer:Buffer.from(source,'base64')})
  await page.getByText(filename,{exact:true}).waitFor()
  assert(await page.locator('#undo').isDisabled())
  assert(await page.locator('#redo').isDisabled())
  assert.match(await page.innerText('#transfer'),/auracolor\.aunysillyme\.dev/)
  await page.locator('#temperature').fill('20')
  const warm=[110,100,90,255]
  await save('#save','AuraColor',warm)
  await context.setOffline(false)
  await connection(true)
  await page.selectOption('#engineMode','grade')
  await save('#save','AuraColor',warm)
  assert.equal(network.length,0,'Opening, editing, reconnecting and local exports must stay local')

  // Read each status update, including progress received in the same chunk as the frame.
  const progress=await page.evaluateHandle(()=>{
    const status=document.querySelector('#engineStatus')
    const seen=[]
    const observer=new MutationObserver(records=>{
      for(const r of records) for(const node of r.addedNodes) seen.push(node.textContent)
      if(status.textContent.includes('PNG ready')) {
        observer.disconnect()
      }
    })
    observer.observe(status,{childList:true})
    return seen
  })
  await save('#render','AuraLume-grade',graded)
  assert((await progress.jsonValue()).some(line=>line.includes('50%')))
  await progress.dispose()
  assert.equal(posts.length,1)
  const headers=posts[0].headers()
  assert.equal(headers.origin,'null')
  assert.equal(headers.accept,mime)
  assert.equal(headers['x-mode'],'grade')
  assert.equal(headers['x-grade-strength'],undefined)
  assert.equal(headers['x-keep-grade'],undefined)
  assert.equal(headers['x-width'],String(width))
  assert.equal(headers['x-height'],String(height))
  assert.equal(headers['content-type'],'application/octet-stream')
  assert(!JSON.stringify(headers).includes(filename))
  assert.deepEqual(posts[0].postDataBuffer(),Buffer.alloc(width*height*4,Buffer.from(warm)))

  // Keep the second response pending until the user's Cancel has taken effect.
  await Promise.all([
    page.waitForRequest(r=>r.method()==='POST' && r.url()===endpoint),
    page.click('#render'),
  ])
  assert(await page.locator('#render').isDisabled())
  assert(await page.locator('#engineMode').isDisabled())
  await page.click('#cancel')
  await status('Canceled.')
  assert(await page.locator('#cancel').isHidden())
  assert(await page.locator('#engineMode').isEnabled())
  assert.equal(posts.length,2)
  release()
  await connection(true)
  await context.setOffline(true)
  await connection(false)
  await status('Use Save PNG offline')
  await page.locator('#temperature').fill('-20')
  await save('#save','AuraColor',[90,100,110,255])
  await context.setOffline(false)
  await connection(true)
  assert.equal(posts.length,2,'Reconnecting must never retry a canceled request')
  await save('#render','AuraLume-grade',graded)
  assert.equal(posts.length,3)
  assert.equal(downloads.length,5,'A canceled render must never produce a download')

  // Only an explicit monthly denial may display the trusted contacts and UTC reset.
  const notice=page.locator('#engineStatus')
  const email=notice.getByRole('link',{name:'Email Auny',exact:true})
  const dm=notice.getByRole('link',{name:'DM Auny on X',exact:true})
  const limited=async(code,reset,message)=>{
    rejection={'x-auralume-error':code,'x-auralume-reset':reset,'retry-after':'60'}
    const before=posts.length
    await page.click('#render')
    if(before===3){
      // Changing an edit during an upload must not hide a monthly refusal.
      await page.locator('#temperature').fill('20')
      releaseDenial()
    }
    await status(message)
    await connection(true)
    assert.equal(posts.length,before+1)
    assert.doesNotMatch(await page.innerText('#engineStatus'),/Untrusted/)
  }
  await page.setViewportSize({width:320,height:800})
  await limited('monthly_limit','2032-01-01T00:00:00.000Z','January 1, 2032 at 00:00 UTC')
  assert.match(await page.innerText('#engineStatus'),/shared 100 minutes/)
  assert.match(await page.innerText('#engineStatus'),/Save PNG locally/)
  assert.equal(await page.innerText('.contact-address'),'auny@aunysillyme.com')
  assert.equal(await notice.locator('a').count(),2)
  assert.equal(await email.getAttribute('href'),'mailto:auny@aunysillyme.com?subject=AuraColor%204K%20-%20More%20AuraLume%20time')
  assert.equal(await dm.getAttribute('href'),'https://x.com/messages/compose?recipient_id=153438388')
  assert.equal(await dm.getAttribute('target'),'_blank')
  assert.equal(await dm.getAttribute('rel'),'noopener noreferrer')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.focus('#render')
  for(const link of [email,dm]){
    await page.keyboard.press('Tab')
    assert(await link.evaluate(element=>document.activeElement===element))
  }
  await save('#save','AuraColor',warm)
  assert.equal(posts.length,4,'Local export after a denial must not retry the upload')
  await page.selectOption('#engineMode','classic')
  assert.equal(await notice.locator('a').count(),0)
  await page.selectOption('#engineMode','grade')
  await limited('monthly_limit','invalid','first of next month')
  await limited('busy','2032-01-01T00:00:00Z','AuraLume is busy')
  assert.equal(await notice.locator('a').count(),0)
  await limited('rate_limit','2032-01-01T00:00:00Z','Wait a minute')
  assert.equal(await notice.locator('a').count(),0)
  rejection=undefined
  await save('#render','AuraLume-grade',graded)
  assert.equal(posts.length,8)
  assert.equal(downloads.length,7,'A rejected request must never produce a download')

  // The service must confirm nondefault grade settings on either response format.
  await page.locator('#gradeStrength').fill('0')
  await save('#render','AuraLume-grade',graded)
  assert.equal(posts.at(-1).headers()['x-grade-strength'],'0')
  override={'x-grade-strength':'99'}
  await page.click('#render')
  await status('did not confirm X-Grade-Strength')
  assert.equal(downloads.length,8)
  override=undefined
  const image=await page.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=960;c.height=64
    const g=c.getContext('2d')
    g.fillStyle='#646464'
    g.fillRect(0,0,959,64)
    return c.toDataURL().split(',')[1]
  })
  await page.locator('#file').setInputFiles({name:'Stillwater.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')})
  await page.getByText('Stillwater.png',{exact:true}).waitFor()
  assert.equal(await page.inputValue('#gradeStrength'),'100')
  await slider.fill('20')
  await page.selectOption('#engineMode','turbo')
  await page.locator('#gradeStrength').fill('37')
  const turbo=async keep=>{
    const before=posts.length
    const [d]=await Promise.all([page.waitForEvent('download'),page.click('#render')])
    assert.equal(d.suggestedFilename(),'AuraLume-turbo-3840x256.png')
    const png=await readFile(await d.path())
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[3840,256])
    assert.equal(posts.length,before+1)
    const req=posts.at(-1)
    assert.equal(req.headers()['x-mode'],'turbo')
    assert.equal(req.headers()['x-keep-grade'],keep?'1':undefined)
    assert.equal(req.headers()['x-grade-strength'],keep?undefined:'37')
    assert.deepEqual([...req.postDataBuffer().subarray(0,4)],warm)
    assert.equal(req.postDataBuffer().at(-1),0)
  }
  await turbo(false)
  await page.check('#keepGrade')
  assert(await page.locator('#gradeStrength').isDisabled())
  await turbo(true)
  override={}
  await page.click('#render')
  await status('did not confirm X-Keep-Grade')
  assert.equal(downloads.length,10)
  await page.selectOption('#engineMode','grade')
  assert(await page.locator('#keepGrade').isHidden())
  assert(await page.locator('#gradeStrength').isEnabled())
  const count=posts.length
  await page.click('#sample')
  await page.getByText('Stillwater',{exact:true}).waitFor()
  await page.locator('#render').dispatchEvent('click')
  assert(await page.locator('#render').isDisabled())
  const originalAmount=await slider.inputValue()
  await slider.fill('30')
  const [local]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>{
    document.getElementById('undo').click()
    document.getElementById('save').click()
  })])
  assert.equal(await slider.inputValue(),originalAmount)
  const identical=await page.evaluate(async png=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],{type:'image/png'}))
    const canvas=new OffscreenCanvas(image.width,image.height)
    canvas.getContext('2d').drawImage(image,0,0)
    const bytes=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)
    const expected=bytes(document.getElementById('after')),actual=bytes(canvas)
    return actual.length===expected.length && actual.every((v,i)=>v===expected[i])
  },(await readFile(await local.path())).toString('base64'))
  assert(identical,'Immediate demo save must include the restored edit')
  assert.equal(posts.length,count)
  for(const r of network) {
    assert.equal(r.url(),endpoint)
    assert(['OPTIONS','POST'].includes(r.method()))
  }
  assert.deepEqual(errors,[])
  console.log('History, local-only demo, Turbo, grade settings, cancellation, limits and local recovery passed.')
} finally {
  release()
  await browser.close()
  await rm(tmp,{recursive:true,force:true})
}
