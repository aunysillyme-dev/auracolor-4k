import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {readFile, mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'

const origin='http://127.0.0.1:4179'
const endpoint=origin+'/api/auralume/v1/render'
const filename='local-only-742.png'
const tmp=await mkdtemp(resolve(tmpdir(),'auracolor-'))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',chromiumSandbox:true})
try {
  const page=await browser.newPage({viewport:{width:1360,height:900},acceptDownloads:true})
  const errors=[],external=[],posts=[],frames=[]
  let interrupt=false,holdGrade=false,release
  const gate=new Promise(resolve=>{release=resolve})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.method()==='POST') posts.push(r)})
  await page.route('**/*',async route=>{
    const r=route.request()
    if(!r.url().startsWith(origin+'/') && !/^(data|blob):/.test(r.url())) {
      external.push(r.url())
      return route.abort()
    }
    if(interrupt && r.url()===endpoint && r.method()==='POST') return route.abort('failed')
    if(holdGrade && r.url()===endpoint && r.method()==='POST') await gate
    if(r.url()===endpoint && r.method()==='POST'){
      const response=await route.fetch({timeout:60000})
      frames.push(await response.body())
      return route.fulfill({response})
    }
    return route.continue()
  })

  const checkLayout=async()=>{
    for(const width of [390,1360]) {
      await page.setViewportSize({width,height:width<800?850:900})
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width)
    }
  }
  const png=async(download,label,width,height)=>{
    const target=resolve(tmp,label+'.png')
    await download.saveAs(target)
    const bytes=await readFile(target)
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
    assert.equal(bytes.readUInt32BE(16),width)
    assert.equal(bytes.readUInt32BE(20),height)
    return bytes
  }
  const localSave=async label=>{
    await page.selectOption('#size','native')
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
    return png(download,label,960,96)
  }
  const checkPost=(r,mode)=>{
    assert.equal(r.url(),endpoint)
    const headers=r.headers()
    assert.equal(headers['x-mode'],mode)
    assert.equal(headers['x-width'],'960')
    assert.equal(headers['x-height'],'96')
    assert.equal(headers['content-type'],'application/octet-stream')
    assert(!JSON.stringify(headers).includes(filename))
    const input=r.postDataBuffer()
    assert.equal(input?.length,960*96*4)
    assert(!input.includes(filename))
    for(let i=3;i<input.length;i+=4) assert.equal(input[i],255)
    return input
  }

  await page.goto(origin+'/')
  await page.waitForSelector('#save:enabled')
  await page.waitForSelector('#demoNote')
  assert(await page.locator('#engineMode').isHidden())
  await page.locator('#render').dispatchEvent('click')
  await checkLayout()
  assert.equal(posts.length,0,'Opening the editor must stay local')
  for(const [w,h,mode,reason] of [[3840,2,'classic','already 4K'],[800,96,'fast','960'],[960,64,'quality','transparency']]){
    const image=await page.evaluate(([w,h])=>{
      const c=document.createElement('canvas');c.width=w;c.height=h
      return c.toDataURL().split(',')[1]
    },[w,h])
    const name='blocked-'+mode+'.png'
    await page.locator('#file').setInputFiles({name,mimeType:'image/png',buffer:Buffer.from(image,'base64')})
    await page.getByText(name,{exact:true}).waitFor()
    await page.selectOption('#engineMode',mode)
    await page.click('#render')
    await page.waitForFunction(reason=>document.querySelector('#engineStatus').textContent.includes(reason),reason)
    assert.equal(posts.length,0,'Unsupported inputs must stay local')
  }
  const data=await page.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=960;c.height=96
    const ctx=c.getContext('2d')
    const gradient=ctx.createLinearGradient(0,0,c.width,c.height)
    gradient.addColorStop(0,'#ce6b42')
    gradient.addColorStop(.5,'#eed5a1')
    gradient.addColorStop(1,'#38678a')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,c.width,c.height)
    ctx.fillStyle='#49322a'
    for(let x=0;x<c.width;x+=40) ctx.fillRect(x,60,16,24)
    return c.toDataURL().split(',')[1]
  })
  await page.locator('#file').setInputFiles({name:filename,mimeType:'image/png',buffer:Buffer.from(data,'base64')})
  await page.getByText(filename,{exact:true}).waitFor()
  await page.locator('#temperature').fill('24')
  await page.waitForFunction(()=>{
    const red=id=>document.querySelector(id).getContext('2d').getImageData(10,10,1,1).data[0]
    return red('#after')!==red('#before')
  })
  const first=await localSave('local')
  assert.equal(posts.length,0,'Opening, editing and saving must stay local')

  for(const mode of ['grade','classic','fast','quality']) {
    const count=posts.length
    await page.selectOption('#engineMode',mode)
    assert.equal(posts.length,count,'Selecting a mode must stay local')
    holdGrade=mode==='grade'
    const changeLocalOutput=async()=>{
      if(!holdGrade)return
      await page.waitForRequest(endpoint)
      await page.selectOption('#size','4k')
      release()
    }
    const [response,download]=await Promise.all([
      page.waitForResponse(r=>r.url()===endpoint && r.request().method()==='POST',{timeout:60000}),
      page.waitForEvent('download',{timeout:60000}),
      changeLocalOutput(),
      page.click('#render'),
    ])
    assert.equal(posts.length,count+1)
    holdGrade=false
    const input=checkPost(posts[count],mode)
    assert.equal(response.request(),posts[count])
    assert.equal(response.status(),200)
    const [w,h]=mode==='grade'?[960,96]:[3840,384]
    const headers=response.headers()
    assert.equal(headers['content-type'],'application/octet-stream')
    assert.equal(headers['x-width'],String(w))
    assert.equal(headers['x-height'],String(h))
    const output=frames[count]
    assert.equal(output.length,w*h*4)
    const bytes=await png(download,mode,w,h)
    if(mode==='grade') {
      assert(output.some((v,i)=>i%4!==3 && v!==input[i]),'Grade must change RGB values')
      const decoded=await page.evaluate(async url=>{
        const img=new Image()
        img.src=url
        await img.decode()
        const c=document.createElement('canvas')
        c.width=img.width;c.height=img.height
        const ctx=c.getContext('2d')
        ctx.drawImage(img,0,0)
        return [...ctx.getImageData(10,10,1,1).data]
      },'data:image/png;base64,'+bytes.toString('base64'))
      const offset=(10*w+10)*4
      assert.deepEqual(decoded,[...output.subarray(offset,offset+4)])
    }
    console.log('Verified',mode,'one explicit request and PNG',w,h)
  }

  interrupt=true
  await page.selectOption('#engineMode','grade')
  assert.equal(posts.length,4)
  await Promise.all([
    page.waitForEvent('requestfailed',r=>r.url()===endpoint && r.method()==='POST'),
    page.click('#render'),
  ])
  await page.waitForFunction(()=>document.querySelector('#engineStatus').textContent.includes('AuraLume failed.'))
  assert.equal(posts.length,5)
  checkPost(posts[4],'grade')
  await checkLayout()
  await page.locator('#temperature').fill('-24')
  await page.waitForFunction(()=>{
    const red=id=>document.querySelector(id).getContext('2d').getImageData(10,10,1,1).data[0]
    return red('#after')<red('#before')
  })
  const second=await localSave('recovered')
  assert(!first.equals(second),'Local edits must still change the saved image after an interruption')
  assert.equal(posts.length,5,'Local recovery must never retry a private request')
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[])
  console.log('Connected workflow and local recovery passed.')
} finally {
  await browser.close()
  await rm(tmp,{recursive:true,force:true})
}
