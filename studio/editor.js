'use strict'
// BROWSER_PREVIEW
'use strict'
const $=s=>document.getElementById(s), canvas=$('before'), result=$('after'), stage=$('stage'), pair=$('pair')
const controls=['cast','blacks','light','saturation','warm','sharp','depth'], viewButtons=[...document.querySelectorAll('[data-mode]')]
const baselines=[...document.querySelectorAll('[data-baseline]')]
const defaults=()=>({natural:true,scene:false,preserveLighting:true,cast:100,blacks:100,light:0,saturation:0,warm:null,sharp:0,depth:0,anchor:null,sample:null})
const isPop=o=>o.sharp===Detail.pop.sharp&&o.depth===Detail.pop.depth
const hasDetail=o=>o.sharp>0||o.depth>0
let items=[],active=-1,current=null,view=innerWidth<650||innerHeight>innerWidth*.92?'wipe':'pair',capture='',pointer=null,job=0,scheduled,timer
const hex=(d,i=0)=>'#'+Array.from(d.slice(i,i+3)).map(c=>Math.round(c).toString(16).padStart(2,'0')).join('').toUpperCase()
const text=(id,value)=>$(id).textContent=value
// EDIT_HISTORY
function message(msg,err=false){
  clearTimeout(timer);const n=$('notice')
  text('notice',String(msg));n.setAttribute('role',err?'alert':'status');n.hidden=false
  if(!err)timer=setTimeout(()=>n.hidden=true,2500)
}
$('notice').onclick=()=>$('notice').hidden=true
function attach(item){
  const i=items.length
  const b=document.createElement('button'),im=new Image(),num=document.createElement('span')
  b.type='button';b.className='thumb';b.setAttribute('aria-label','Open '+item.name);b.title=item.name
  im.alt='';im.src=item.thumb||item.src;num.textContent=String(i+1).padStart(2,'0')
  b.append(im,num);b.onclick=()=>show(items.findIndex(o=>o.button===b))
  $('strip').insertBefore(b,$('photoCount'));items.push({...item,button:b,settings:{...defaults(),...item.settings}})
}
async function show(index){
  if(!items[index])return
  editHistory.finish()
  const tick=++job,item=items[index]
  $('save').disabled=true;$('loading').hidden=false
  cancelAnimationFrame(scheduled);scheduled=null
  try {
    const im=new Image();im.src=item.src
    await im.decode()
    if(tick!==job)return
    const w=im.naturalWidth,h=im.naturalHeight
    if(!w||!h||w*h>25000000||Math.max(w,h)>16384)throw new Error('Choose a still up to 25 megapixels and 16,384 pixels per side.')
    let temp=document.createElement('canvas');temp.width=w;temp.height=h
    let ctx=temp.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'})
    ctx.drawImage(im,0,0)
    const original=ctx.getImageData(0,0,w,h)

    const alg=ColorCheck.analyze(original.data,w,h)
    const firstOpen=$('editor').hidden
    showWorkspace(true)
    if(firstOpen)window.scrollTo(0,0)
    for(const el of [canvas,result]) {el.width=w;el.height=h}
    current?.analysis?.abort()
    current={scene:item.scene,w,h,original,alg,adj:null,options:item.settings,x:Math.floor(w*.5),y:Math.floor(h*.46)}
    sliderPreview.source(temp)
    temp.width=temp.height=1
    active=index
    items.forEach((v,j)=>v.button.setAttribute('aria-pressed',String(index===j)))
    text('name',item.name);text('resolution',w+' × '+h);text('credit',' / '+item.credit)
    text('photoCount',String(index+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0'))
    const strip=$('strip');strip.scrollLeft=Math.max(0,item.button.offsetLeft-strip.offsetLeft-strip.clientWidth/2+item.button.offsetWidth/2)
    setTool('');position(50);fit();sync()
    chooseBaseline(item.compare??'original',false)
    paint()
    if(scenePending())startScene()
  }catch(e){
    if(tick!==job)return
    message('Could not open '+item.name+'. '+e.message,true)
    if(item.button!==items[active]?.button){
      item.button.remove()
      if(item.src.startsWith('blob:'))URL.revokeObjectURL(item.src)
      items.splice(index,1)
      if(active>index)active--
      items.forEach((it,j)=>it.button.querySelector('span').textContent=String(j+1).padStart(2,'0'))
      if(items.length>index&&!current)await show(index)
    }
  }
  finally{if(tick===job){$('save').disabled=!current||scenePending();$('loading').hidden=true}}
}
function histogram(d){
  const hist=new Uint32Array(256)
  for(let i=0;i<d.length;i+=4)if(d[i+3]>=100)hist[Math.round(ColorCheck.Y(d[i],d[i+1],d[i+2]))]++
  return hist
}
function scenePending(){
  return !!current?.options.scene&&!current.scene
}
function sceneUI(){
  const c=current
  $('scenePanel').hidden=!c.options.scene
  $('save').disabled=scenePending()||!$('loading').hidden
  if(!c.options.scene)return
  $('runScene').hidden=!!c.scene||!!c.analysis
  $('lightChoice').hidden=!c.scene
  $('preserveLighting').checked=c.options.preserveLighting
  if(c.scene){
    const found=c.scene.maps.seg.found
    const prominent=['person','dog','cat','bicycle','motorcycle','car','boat','light','snow','sky']
    const labels=[...found].sort((a,b)=>Number(prominent.includes(b))-Number(prominent.includes(a)))
    const summary=labels.slice(0,5).map(label=>label.replaceAll('-',' ')).join(', ')
    text('sceneStatus',summary?'Detected '+summary+'.':'Using relative depth. No confident object matches.')
    $('sceneStatus').title=found.join(', ')
  }else if(!c.analysis){
    $('sceneStatus').title=''
    text('sceneStatus','About 101 MB on first use. Your image stays on this device.')
  }
}
let modelsReady=false
async function startScene(confirmed=false){
  if(!scenePending()||current.analysis)return
  const c=current,item=items[active]
  const demo=examples.find(d=>d.src===(item.demoSource || item.src))?.src.replace('.webp','')
  if(!demo&&!confirmed&&!modelsReady)return
  const task=c.analysis=new AbortController()
  const progress=msg=>{if(c===current&&!task.signal.aborted)text('sceneStatus',msg)}
  sceneUI()
  progress('Preparing scene…')
  try{
    const engine=await import('./scene-client.js')
    const maps=await engine.analyze(c,demo,task.signal,progress)
    if(task.signal.aborted||current!==c)return
    if(!demo)modelsReady=true
    c.scene=item.scene={maps,render:engine.render}
    c.analysis=null
    sync();paint()
  }catch(error){
    if(task.signal.aborted||current!==c)return
    c.analysis=c.scene=item.scene=null
    c.options.scene=false
    editHistory.sceneFailed()
    console.error(error)
    sync();paint()
    message('Using Natural. Scene-aware could not finish. '+error.message,true)
  }
}
$('runScene').onclick=()=>startScene(true)
$('preserveLighting').onchange=e=>{
  if(!current?.options.scene)return
  current.options.preserveLighting=e.target.checked
  sync();paint()
}
// Cache the slower correction and detection separately from the two finishing
// sliders. They always start with the same pixels, including during a drag.
function finish(c,base,profile){
  return Lighting.apply(c.original.data,base,profile,c.options)
}
function colorOnly(c){
  const o=c.options
  const scene=o.scene&&c.scene
  const key=JSON.stringify([o.natural,!!scene,scene&&o.preserveLighting,o.cast,o.blacks,o.light,o.anchor,o.sample])
  if(key!==c.baseKey){
    let pixels=o.natural ? NaturalColor.apply(c.original.data,c.w,c.h,c.alg,o) : ColorCheck.apply(c.original.data,c.alg,o)
    if(scene)pixels=scene.render({pixels:c.original.data,base:pixels,width:c.w,height:c.h,
      texture:Detail.prepare(pixels,c.w,c.h),maps:scene.maps},o.preserveLighting,o)
    c.base=pixels
    c.profile=Lighting.analyze(c.original.data,pixels,c.w,c.h,scene?.maps?.seg)
    c.baseKey=key
    c.colorKey=null
  }
  const colorKey=JSON.stringify([o.saturation,o.warm])
  if(colorKey!==c.colorKey){
    c.maps=null
    c.color=new ImageData(finish(c,c.base,c.profile),c.w,c.h)
    c.colorHist=histogram(c.color.data)
    c.colorKey=colorKey
    syncRecovery(c)
  }
  return c.color
}
function chooseBaseline(which,manual=true){
  if(!current)return
  const c=current
  if(which==='color'&&!hasDetail(c.options))which='original'
  items[active].compare=which
  if(manual&&view==='after')mode('pair')
  const first=which==='first'
  const baselineLabel=(c.options.scene?'Natural':'Adaptive')+(hasDetail(c.options)?(isPop(c.options)?' + Pop':' + detail'):'')
  const label=first?(c.options.natural?baselineLabel:'First pass'):which==='color'?'Color only':'Original'
  const baselineKey=JSON.stringify(c.options)
  if(first&&c.firstKey!==baselineKey){
    const o=c.options
    const sourceKey=JSON.stringify([o.scene,o.natural,o.cast,o.blacks,o.light,o.anchor,o.sample])
    if(c.reference?.key!==sourceKey){
      const data=o.scene?NaturalColor.apply(c.original.data,c.w,c.h,c.alg,o)
        :ColorCheck.apply(c.original.data,c.alg,o.natural?o:{firstPass:true})
      c.reference={key:sourceKey,data,profile:Lighting.analyze(c.original.data,data,c.w,c.h)}
    }
    let base=finish(c,c.reference.data,c.reference.profile)
    if(c.options.natural&&hasDetail(c.options))base=Detail.apply(base,Detail.prepare(base,c.w,c.h),c.options)
    c.first=new ImageData(base,c.w,c.h)
    c.firstHist=histogram(c.first.data)
    c.firstKey=baselineKey
  }else if(!first){
    c.first=c.firstHist=c.firstKey=c.reference=null
  }
  c.compare=first?c.first:which==='color'?colorOnly(c):c.original
  c.compareHist=first?c.firstHist:which==='color'?c.colorHist:c.alg.hist
  canvas.getContext('2d').putImageData(c.compare,0,0)
  baselines.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.baseline===which)))
  for(const el of ['oldTag','keyRef'])text(el,label)
  canvas.setAttribute('aria-label',label+' artwork')
  if(c.adj){plot(c.compareHist,c.afterHist);readColor()}
}
baselines.forEach(btn=>btn.onclick=()=>chooseBaseline(btn.dataset.baseline))
function fit(){
  if(!current)return
  const {w,h}=current, count=view==='pair'?2:1
  const W=stage.clientWidth,H=stage.clientHeight,gap=count===1?0:parseFloat(getComputedStyle(pair).columnGap)||0
  const stacked=count===2&&Math.min(W,(H-gap)*w/(2*h))>Math.min((W-gap)/2,H*w/h)*1.04
  pair.style.flexDirection=stacked?'column':'row'
  const iw=Math.max(1,Math.floor(stacked?Math.min(W,(H-gap)*w/(2*h)):Math.min((W-gap)/count,H*w/h)))
  const ih=Math.round(iw*h/w)
  pair.style.width=(stacked?iw:iw*count+gap)+'px';pair.style.height=(stacked?2*ih+gap:ih)+'px'
  $('left').style.height=$('right').style.height=ih+'px'
  $('left').style.width=$('right').style.width=iw+'px'
}
new ResizeObserver(fit).observe(stage)
function mode(v) {
  view=v;stage.dataset.view=v
  viewButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===v)))
  $('divider').hidden=v!=='wipe';position(50);fit();setTool('')
}
function position(p){
  p=Math.min(100,Math.max(0,p))
  $('divider').value=p;pair.style.setProperty('--pos',p+'%')
  $('oldTag').hidden=view==='wipe'&&p<22
  $('newTag').hidden=view==='wipe'&&p>78
}
$('divider').oninput=e=>position(+e.target.value)
function showValue(id,value){
  const el=$(id)
  el.value=value
  const pct=100*(value-el.min)/(el.max-el.min)
  el.style.setProperty('--val',pct+'%')
  if(id==='saturation'){
    el.style.setProperty('--start',Math.min(50,pct)+'%')
    el.style.setProperty('--end',Math.max(50,pct)+'%')
  }
  const signed=id==='light'||id==='saturation'
  text(id+'Out',(signed&&value>0?'+':'')+value+(signed?'':'%'))
}
function syncRecovery(c){
  const o=c.options,auto=o.warm==null
  const amount=Lighting.level(c.profile||{amount:0},o)
  showValue('warm',amount)
  $('warmAuto').setAttribute('aria-pressed',String(auto))
  $('warmAuto').title=auto?'Switch to manual at zero to compare':'Detect faded warm light again'
  $('warm').setAttribute('aria-valuetext',(auto?'Automatic, ':'Manual, ')+amount+'%')
  let hint=''
  if(auto){
    if(o.sample)hint='Auto paused for your neutral reference.'
    else if(o.cast===0)hint='Auto paused while tint removal is off.'
    else if(o.scene&&!o.preserveLighting)hint='Auto paused while Preserve lighting is off.'
    else if(scenePending())hint='Waiting for scene analysis.'
    else hint=amount?'Restoring faded warm highlights.':'No faded warm highlights detected.'
  }else hint='Manual recovery. Select Auto to detect warm light.'
  text('warmHint',hint)
}
function sync(slider){
  if(!current)return
  editHistory.record(slider)
  const o=current.options
  const preset=isPop(o),detail=hasDetail(o)
  $('pop').setAttribute('aria-pressed',String(preset))
  $('clearDetail').hidden=!detail
  $('compareColor').disabled=!detail
  $('compareColor').title=detail?'Compare with the same colors before sharpening and depth':'Turn on Pop or move a detail slider to compare'
  if(!detail&&items[active].compare==='color')chooseBaseline('original',false)
  sceneUI()
  const method=o.scene&&current.scene?'Scene-aware':o.natural?'Natural':'Adaptive'
  const caption=method+(preset?' + Pop':detail?' + detail':'')
  $('adaptive').setAttribute('aria-pressed',String(!o.natural))
  $('natural').setAttribute('aria-pressed',String(o.natural&&!o.scene))
  $('scene').setAttribute('aria-pressed',String(o.scene))
  text('firstRef',o.scene?'Natural':o.natural?'Adaptive':'First pass')
  $('firstRef').title=o.scene?'Compare with Natural at these settings':o.natural?'Compare with the Adaptive correction':'Before the extra adaptive shadow correction'
  text('newTag',caption);text('keyAdj',caption)
  for(const id of controls)if(id!=='warm')showValue(id,o[id])
  syncRecovery(current)
  text('mode',o.sample||o.anchor!=null?'Custom reference':o.light===0&&o.cast===100&&o.blacks===100&&o.saturation===0&&o.warm==null?'Auto correction':'Custom correction')
  const a=current.alg
  const added=a.adaptive.strength
  const override=o.anchor!=null||o.blacks===0
  $('advice').parentNode.dataset.level=override||added<.01?'base':'active'
  text('advice',o.anchor!=null?'Manual black point':o.blacks===0?'Black adjustment off':added<.01?'No extra black adjustment':added>.72?'Deeper blacks for similar tones':'Moderate shadow contrast')
  const hasTint=Math.max(...a.cast)-Math.min(...a.cast)>.01
  const channel=['red','green','blue'][a.cast.indexOf(Math.max(...a.cast))]
  const missing=['red','green','blue'][a.cast.indexOf(Math.min(...a.cast))]
  let detected=channel==='red'&&missing==='blue'?'Warm':channel==='blue'&&missing==='red'?'Cool':missing==='green'?'Magenta':channel==='green'?'Green':channel==='blue'?'Blue':'Red'
  const hint=o.sample?'Neutral set to '+hex(o.sample):hasTint?detected+' tint estimated':'No clear tint detected'
  if(o.natural&&!override)text('advice',o.cast?'Regional color and shadow detail':'Shadow detail only')
  if(o.natural&&!o.sample){
    const balance=o.cast?'Regional lighting estimated.':'Automatic tint removal is off.'
    const point=o.anchor!=null?'Black sampled at '+o.anchor.toFixed(0)+'/255.':'Use Neutral to choose a known gray or white.'
    text('sourceNote',balance+' '+point)
    return
  }
  text('sourceNote',hint+'. '+(o.anchor!=null?'Black sampled at '+o.anchor.toFixed(0)+'/255.':a.toe<.2?'Black point left in place.':'Deep shadows near '+a.floor+'/255.'))
}
function plot(before,after){
  const h=$('hist'),ctx=h.getContext('2d'),w=h.width,height=h.height
  ctx.clearRect(0,0,w,height)
  const series=[before,after].map(hist=>Array.from(hist,(v,i)=>Math.sqrt(v*.5+(hist[i-1]||0)*.25+(hist[i+1]||0)*.25)))
  const peak=Math.max(1,...series[0],...series[1])
  series.forEach((s,i)=>{
    ctx.beginPath();ctx.moveTo(0,height)
    s.forEach((v,j)=>ctx.lineTo(j*(w-1)/255,height-1-(height-9)*v/peak))
    ctx.lineWidth=2.75;ctx.strokeStyle=i?'#ff926b':'#cacbd0';ctx.stroke()
    ctx.lineTo(w,height);ctx.closePath();ctx.fillStyle=i?'#ff926b2c':'#b4b6b928';ctx.fill()
  })
}
function paint(){
  sliderPreview.cancel()
  cancelAnimationFrame(scheduled);scheduled=null
  if(!current)return
  const {w,h,options}=current
  const color=colorOnly(current)
  if(items[active].compare==='first'&&current.firstKey!==JSON.stringify(options))chooseBaseline('first',false)
  if(items[active].compare==='color'&&current.compare!==color)chooseBaseline('color',false)
  let adj=color.data
  if(hasDetail(options)){
    current.maps??=Detail.prepare(adj,w,h)
    adj=Detail.apply(adj,current.maps,options)
  }
  current.adj=adj
  result.getContext('2d').putImageData(new ImageData(adj,w,h),0,0)
  current.afterHist=adj===color.data?current.colorHist:histogram(adj)
  plot(current.compareHist,current.afterHist);readColor()
}
function readColor(){
  if(!current?.adj)return
  const i=4*(current.w*current.y+current.x)
  for(const [prefix,data] of [['b',current.compare.data],['a',current.adj]]){
    const color=hex(data,i);$(prefix+'Swatch').style.backgroundColor=color;text(prefix+'Text',color)
  }
}
function setTool(tool){
  capture=tool
  for(const id of ['neutral','black'])$(id).setAttribute('aria-pressed',String(id===tool))
  document.body.classList.toggle('picking',!!tool)
  text('sampleHelp',tool==='neutral'?'Tap a white or gray area with some detail. Both views sample the original.':tool==='black'?'Tap a deep shadow you want to set to black. The darkest details may disappear.':'Choose a dropper, then tap the part of the image that should be gray, white or black.')
  text('hint',tool?'Tap a reference point.':view==='wipe'?'Drag to compare.':innerWidth<650?'Tap to sample.':'Point at a color to compare.')
}
function usePoint(e){
  if(!current)return
  const picture=view==='wipe'?pair:e.target.closest('.picture')
  if(!picture)return
  const r=picture.getBoundingClientRect()
  current.x=Math.min(current.w-1,Math.max(0,Math.floor((e.clientX-r.left)*current.w/r.width)))
  current.y=Math.min(current.h-1,Math.max(0,Math.floor((e.clientY-r.top)*current.h/r.height)))
  readColor()
  if(capture&&e.type==='pointerdown'){
    const {x,y,w,h,original,options}=current,d=original.data,avg=[0,0,0];let n=0
    for(let v=Math.max(0,y-2);v<Math.min(h,y+3);v++)for(let u=Math.max(0,x-2);u<Math.min(w,x+3);u++){
      let ix=(v*w+u)*4
      if(d[ix+3]<100)continue
      for(let j=0;j<3;j++)avg[j]+=d[ix+j]
      n++
    }
    if(!n)return message('Choose an opaque area.')
    const rgb=avg.map(c=>c/n),lum=ColorCheck.Y(...rgb)
    if(capture==='neutral'){
      if(lum<25||lum>252||Math.max(...rgb)-Math.min(...rgb)>lum*.72)return message('Try a lighter gray or white area with less color and some texture.')
      options.sample=rgb;options.cast=100
    }else{
      if(lum>70)return message('That area is too bright for a black point. Choose a darker shadow.')
      options.anchor=lum;options.blacks=100
    }
    setTool('');sync();paint()
  }else if(pointer===e.pointerId&&view==='wipe')position((e.clientX-r.left)*100/r.width)
}
pair.onpointerdown=e=>{
  if(!capture&&view==='wipe'){pointer=e.pointerId;pair.setPointerCapture(e.pointerId)}
  usePoint(e)
}
pair.onpointermove=usePoint
pair.onlostpointercapture=pair.onpointerup=pair.onpointercancel=()=>pointer=null
for(let id of ['neutral','black'])$(id).onclick=()=>setTool(id===capture?'':id)
for(let id of controls)$(id).oninput=e=>{
  if(!current)return
  current.options[id]=+e.target.value;sync(id)
  if(!sliderPreview.request()&&!scheduled)scheduled=requestAnimationFrame(paint)
}
$('warmAuto').onclick=()=>{
  if(!current)return
  const o=current.options
  o.warm=o.warm==null?0:null
  sync();paint()
}
for(const method of ['adaptive','natural','scene'])$(method).onclick=()=>{
  if(!current)return
  const o=current.options
  if(o.scene===(method==='scene')&&o.natural===(method!=='adaptive'))return
  current.analysis?.abort()
  current.analysis=null
  o.scene=method==='scene'
  o.natural=method!=='adaptive'
  setTool('');sync();paint()
  if(o.scene)startScene()
}
$('reset').onclick=()=>{
  if(!current)return
  const {natural,scene}=current.options
  current.analysis?.abort()
  current.analysis=null
  current.options=items[active].settings={...defaults(),natural,scene:scene&&!!current.scene}
  setTool('');sync();paint()
}
function setDetail(on){
  if(!current)return
  Object.assign(current.options,on?Detail.pop:{sharp:0,depth:0})
  setTool('');sync();paint()
}
$('pop').onclick=()=>current&&setDetail(!isPop(current.options))
$('clearDetail').onclick=()=>setDetail(false)
$('help').onclick=()=>$('guide').showModal()
$('closeHelp').onclick=()=>$('guide').close()
$('guide').onclick=e=>{if(e.target===$('guide'))$('guide').close()}
viewButtons.forEach(b=>b.onclick=()=>mode(b.dataset.mode))
function upload(files){
  if(!files.length)return
  $('notice').hidden=true
  let next=items.length;let bad=[]
  for(const file of files){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)){bad.push(file.name);continue}
    attach({name:file.name,credit:'Local image',src:URL.createObjectURL(file),id:file.name.replace(/\.[^.]+$/,'')})
  }
  if(items.length>next)show(next)
  if(bad.length)message('Choose a PNG, JPEG or WebP still. Unsupported files include '+bad.join(', ')+'.',true)
}
$('open').onclick=()=>$('file').click()
$('choose').onclick=()=>$('file').click()
$('file').onchange=e=>{upload(e.target.files);e.target.value=''}
document.ondragover=e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))document.body.classList.add('drag')}
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drag')}
document.ondrop=e=>{e.preventDefault();if(document.querySelector('dialog[open]')){document.body.classList.remove('drag');return}document.body.classList.remove('drag');upload(e.dataTransfer.files)}
document.onpaste=e=>{if(e.clipboardData?.files?.length&&!document.querySelector('dialog[open]'))upload(e.clipboardData.files)}
document.ondragend=()=>document.body.classList.remove('drag')
$('save').onclick=()=>{
  if(!current)return
  if(scenePending())return
  sliderPreview.flush()
  const filename=items[active].id+(current.options.scene?'-scene-aware':current.options.natural?'-natural':'')+(isPop(current.options)?'-pop':hasDetail(current.options)?'-detail':current.options.natural?'':'-adaptive')+'.png'
  result.toBlob(blob=>{
    if(!blob)return message('The browser could not encode this PNG. Try a smaller image.',true)
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=filename
    document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  },'image/png')
}
document.onkeydown=e=>{
  if(document.querySelector('dialog[open]'))return
  if(e.key==='Escape'){setTool('');$('notice').hidden=true}
  if(!items.length||e.target.tagName==='INPUT'||e.metaKey||e.ctrlKey||e.altKey)return
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();show((active+items.length+(e.key==='ArrowRight'?1:-1))%items.length)
  }
}
function showWorkspace(open){
  document.body.classList.toggle('editing',open)
  $('home').hidden=open
  for(const id of ['editor','save','open'])$(id).hidden=!open
}
function clearImages(){
  sliderPreview.source(null)
  current?.analysis?.abort()
  job++
  cancelAnimationFrame(scheduled);scheduled=null
  for(const it of items){
    if(it.src.startsWith('blob:'))URL.revokeObjectURL(it.src)
    it.button.remove()
  }
  items=[];current=null;active=-1
  for(const el of [canvas,result])el.width=el.height=1
  $('hist').getContext('2d').clearRect(0,0,$('hist').width,$('hist').height)
  $('name').textContent='';$('file').value=''
  $('loading').hidden=$('notice').hidden=true
  $('save').disabled=true
  showWorkspace(false);setTool('')
  window.scrollTo(0,0);$('choose').focus({preventScroll:true})
}
$('startOver').onclick=clearImages
const demos=[
  ['coast','Coastal light','A windblown portrait at the seaside'],
  ['midnight','Midnight window','A black cat by a rainy window at night'],
  ['sorbet','Sugar pastels','A stack of pastel macarons'],
  ['alpine','Alpine air','A canoe on a turquoise lake beneath snowcapped peaks'],
  ['arcade','Lantern lane','An illustrated side street lit by lanterns at dusk'],
  ['dog','Midnight rain','A dog in the rain at night'],
  ['market','Twilight market','An outdoor market at twilight'],
  ['studio','Pottery studio','A ceramicist in a white shirt holding a porcelain bowl'],
  ['diner','Neon diner','A cream coupe reflecting pink and cyan diner lights on a rainy night'],
  ['snow','Alpine sunrise','A red cabin in fresh snow below peach-lit mountain peaks']
].map(([key,name,alt])=>({id:key==='coast'?'coastal-light':key,name,alt,credit:'AI demo',
  src:key+'.webp',thumb:key+'-thumb.webp',before:key+(key==='dog'||key==='market'?'.webp':'-before.webp'),after:'quality-v2/'+key+'.jpg'}))
let selectedDemo=0,previewRequest=0
const examples=demos
const choices=$('demoChoices')
function loadPair(src){
  const img=new Image();img.src=src
  return img.decode().then(()=>img)
}
async function selectDemo(index){
  const ticket=++previewRequest,item=demos[index]
  selectedDemo=index
  $('sample').setAttribute('aria-busy','true')
  try{
    // Commit the pair together. A slow load cannot replace a later selection.
    const [before,after]=await Promise.all([loadPair(item.before),loadPair(item.after)])
    if(ticket!==previewRequest)return
    before.id='portrait';after.id='corrected'
    before.alt=item.alt+' before correction'
    after.alt=item.alt+' processed with AuraLume Quality 4K'
    before.draggable=after.draggable=false
    $('portrait').replaceWith(before);$('corrected').replaceWith(after)
    text('demoName',item.name)
    Array.from(choices.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    if(+split.value<12||+split.value>88)changeSplit(44)
  }catch(error){
    if(ticket!==previewRequest)return
    selectedDemo=Array.from(choices.children).findIndex(b=>b.getAttribute('aria-pressed')==='true')
    message('Could not preview '+item.name+'. '+error.message,true)
  }finally{
    if(ticket===previewRequest)$('sample').removeAttribute('aria-busy')
  }
}
demos.forEach((item,i)=>{
  const b=document.createElement('button'),img=new Image()
  b.type='button';b.title=item.name
  b.setAttribute('aria-label','Preview '+item.name);b.setAttribute('aria-pressed',String(i===0))
  img.src=item.thumb;img.alt='';img.draggable=false
  b.append(img);choices.append(b)
  b.onclick=()=>selectDemo(i)
  b.onkeydown=e=>{
    const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
    if(!step)return
    e.preventDefault();e.stopPropagation()
    const next=(i+step+demos.length)%demos.length
    choices.children[next].focus();selectDemo(next)
  }
})
$('demo').onclick=()=>{
  $('notice').hidden=true
  for(const item of examples)if(!items.some(i=>i.src===item.src))attach(item)
  show(items.findIndex(i=>i.src===demos[selectedDemo].src))
}

const split=$('split'),sample=$('sample')
function changeSplit(value){
  const at=Math.min(100,Math.max(0,Math.round(value)))
  sample.style.setProperty('--split',at+'%')
  split.value=at
  split.setAttribute('aria-valuetext',at+'% original, '+(100-at)+'% corrected')
  sample.querySelector('.initial').hidden=at<28
  sample.querySelector('.finish').hidden=at>72
}
split.oninput=()=>changeSplit(+split.value)
function moveDemo(e){
  const r=sample.getBoundingClientRect()
  changeSplit((e.clientX-r.left)*100/r.width)
}
split.onpointerdown=e=>{
  e.preventDefault()
  split.focus({preventScroll:true})
  split.setPointerCapture(e.pointerId);moveDemo(e)
}
split.onpointermove=e=>{if(split.hasPointerCapture(e.pointerId))moveDemo(e)}
changeSplit(44)
mode(view)

const query=new URLSearchParams(location.search)
const linkedDemo=examples.find(d=>d.id===query.get('demo'))
if(linkedDemo){
  const natural=query.get('mode')!=='adaptive'
  const scene=query.get('mode')==='scene'
  const compare=natural&&query.get('compare')===(scene?'natural':'adaptive')?'first':'original'
  for(const item of examples)attach({...item,settings:{natural,scene},compare})
  show(examples.indexOf(linkedDemo))
}

for(const id of controls) $(id).addEventListener("change",sliderPreview.release)
