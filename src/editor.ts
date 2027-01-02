import {receiveFrame} from './transport.js'
import {renderBudget,transferBudget} from './budget.js'
import {correct, defaults, hex, histogram, plugins, runPlugins, size4k, type Adjustments} from './core.js'

const el = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T
const file = el<HTMLInputElement>('file')
const save = el<HTMLButtonElement>('save')
const split = el<HTMLInputElement>('split')
const size = el<HTMLSelectElement>('size')
const filter = el<HTMLSelectElement>('plugin')
const dialogs = el<HTMLDialogElement>('about')
const photo = el('photo')
const stage = el('stage')
const source = el<HTMLCanvasElement>('before')
const result = el<HTMLCanvasElement>('after')
const graph = el<HTMLCanvasElement>('hist')
const settings = defaults()
const controls = {temperature:'Temperature', tint:'Tint', brightness:'Brightness', contrast:'Contrast', saturation:'Saturation'}
type Slider = keyof typeof controls
type Reference = 'neutral' | 'black'
let original: ImageData | undefined
let adjusted: ImageData | undefined
let startBins: Uint32Array | undefined
let reference: Reference | null = null
let view = 'wipe'
let selected = 0
let revision = 0
let frame = 0
let busy = false
let demoActive = true
let sourceChanged: () => void
let cursor = [0, 0] as [number, number]

function tell(message: string) { el('message').textContent = message }
function failure(error: unknown) {
  console.error(error)
  tell(error instanceof Error ? error.message : String(error))
}
function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas is unavailable. Try a browser with Canvas 2D support.')
  return ctx
}

function plot(base: Uint32Array, edit: Uint32Array) {
  const ctx = context(graph)
  ctx.clearRect(0,0,512,112)
  const peak = Math.log1p(Math.max(...base,...edit,1))
  for (const bins of [base,edit]) {
    ctx.beginPath()
    ctx.moveTo(0,112)
    bins.forEach((count,i) => ctx.lineTo(i*2,110-Math.log1p(count)/peak*108))
    ctx.lineTo(512,112)
    ctx.fillStyle = bins === base ? '#ced5e42e' : '#ff996e2a'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = bins === base ? '#d4d4db' : '#ff996e'
    ctx.stroke()
  }
}

function read() {
  if (!original || !adjusted) return
  const [x,y] = cursor
  const n = 4*(y*original.width+x)
  for (const [data,value,swatch] of [[original.data,'from','swatch1'],[adjusted.data,'to','swatch2']] as const) {
    const color = hex(data[n]!, data[n+1]!, data[n+2]!)
    el(value).textContent = data[n+3] ? color : 'Clear'
    el(swatch).style.backgroundColor = data[n+3] ? color : 'transparent'
  }
}
function outputSize() {
  return size.value==='4k' ? size4k(source.width,source.height) : {width:source.width,height:source.height}
}
function updateSave() {
  const {width,height} = outputSize()
  save.textContent = busy ? 'Encoding PNG…' : 'Save PNG · ' + width + ' × ' + height
  save.disabled = busy || !adjusted
}
function paint() {
  if (frame) cancelAnimationFrame(frame)
  frame = 0
  if (!original || !startBins) return
  const {width,height} = original
  try {
    let bytes = correct(original.data,settings)
    if (filter.value) bytes = runPlugins(bytes,width,height,plugins.filter(p=>p.id===filter.value))
    adjusted = new ImageData(width,height)
    adjusted.data.set(bytes)
    context(result).putImageData(adjusted,0,0)
    plot(startBins,histogram(bytes))
    read()
  } catch (error) {
    adjusted = undefined
    context(result).clearRect(0,0,width,height)
    failure(error)
  }
  updateSave()
}
function schedule() {
  revision++
  tell('')
  if (!frame) frame = requestAnimationFrame(paint)
}

// One open image, up to 50 reversible edits. Store controls only, never pixel buffers.
graph.before(el('history'))
const undo=el<HTMLButtonElement>('undo'), redo=el<HTMLButtonElement>('redo')
const edits:string[]=[]
let position=-1, drag:Slider|undefined
const snapshot=()=>JSON.stringify([settings,filter.value])
function updateHistory() {
  const changed=!!drag && snapshot()!==edits[position]
  undo.disabled=!changed && position<1
  redo.disabled=changed || position>=edits.length-1
}
function commit() {
  if(!original)return
  drag=undefined
  const next=snapshot()
  if(next!==edits[position]){
    edits.length=position+1
    edits.push(next)
    if(edits.length>51) edits.shift()
    position=edits.length-1
  }
  updateHistory()
}
function finishSlider() { if(drag) commit() }
function refreshEdit() {
  for(const key of Object.keys(controls) as Slider[]) {
    el<HTMLInputElement>(key).value=String(settings[key])
    el(key+'Value').textContent=String(settings[key])
  }
  reference=null
  compare()
  updateHistory()
  schedule()
}
function moveEdit(delta:number) {
  finishSlider()
  const entry=edits[position+delta]
  if(!entry)return
  position+=delta
  const [values,plugin]=JSON.parse(entry) as [Adjustments,string]
  Object.assign(settings,values)
  filter.value=plugin
  refreshEdit()
}
undo.onclick=()=>moveEdit(-1)
redo.onclick=()=>moveEdit(1)
document.addEventListener('keydown',event=>{
  if(!original || dialogs.open || event.defaultPrevented || event.isComposing ||
     event.altKey || !(event.ctrlKey||event.metaKey))return
  const key=event.key.toLowerCase()
  if(key!=='z' && !(key==='y' && event.ctrlKey && !event.shiftKey))return
  event.preventDefault()
  moveEdit(event.shiftKey || key==='y'?1:-1)
})
for (const key of Object.keys(controls) as Slider[]) {
  const label = document.createElement('label')
  label.htmlFor = key
  label.innerHTML = '<span class="row">' + controls[key] + '<output id="' + key + 'Value"></output></span>'
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = '-100'
  slider.max = '100'
  slider.id = key
  slider.oninput = () => {
    if(drag!==key) finishSlider()
    drag=key
    settings[key] = slider.valueAsNumber
    el(key+'Value').textContent = slider.value
    updateHistory()
    schedule()
  }
  for(const event of ['change','blur','pointercancel']) slider.addEventListener(event,finishSlider)
  label.append(slider)
  el('controls').append(label)
}
for (const plugin of plugins) filter.add(new Option(plugin.name,plugin.id))
filter.onchange = () => { commit(); schedule() }
size.onchange = () => { tell(''); updateSave() }

function compare() {
  const cut = view === 'wipe' ? split.value : view === 'edited' ? '0' : '100'
  photo.style.setProperty('--cut',cut+'%')
  split.hidden = el('divider').hidden = view!=='wipe' || !!reference
  photo.classList.toggle('sample',!!reference)
  for (const b of document.querySelectorAll<HTMLElement>('[data-view]')) {
    b.setAttribute('aria-pressed',String(b.dataset.view===view))
  }
  for (const pick of ['neutral','black']) el(pick).setAttribute('aria-pressed',String(reference===pick))
  el('hint').textContent = reference ? reference==='neutral' ? 'Tap white or gray' : 'Tap a dark shadow' :
    view==='wipe' ? 'Drag to compare' : 'Point to sample'
  const tags = []
  if (settings.neutral) tags.push('Neutral ' + hex(...settings.neutral))
  if (settings.black) tags.push('Black point ' + settings.black)
  el('references').textContent = tags.join(' · ')
}
split.oninput = compare
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
  btn.onclick = () => { view = btn.dataset.view!; reference = null; compare() }
}
function point(e:PointerEvent) {
  const r=photo.getBoundingClientRect()
  cursor = [Math.max(0,Math.min(source.width-1,Math.floor((e.clientX-r.left)*source.width/r.width))),
    Math.max(0,Math.min(source.height-1,Math.floor((e.clientY-r.top)*source.height/r.height)))]
  read()
}
photo.onpointermove = point
photo.onpointerdown = e => {
  point(e)
  if (!reference || !original) return
  const offset = 4*(cursor[1]*original.width+cursor[0])
  const data = original.data
  if (!data[offset+3]) return tell('Choose a visible pixel.')
  const r=data[offset]!,g=data[offset+1]!,b=data[offset+2]!
  if (reference==='neutral') {
    if (Math.min(r,g,b)<12) return tell('Choose a lighter white or gray reference.')
    settings.neutral = [r,g,b]
  } else {
    const level = Math.round(.2126*r+.7152*g+.0722*b)
    if (level>100) return tell('Choose a darker point for black.')
    settings.black = level
  }
  reference=null
  commit()
  compare()
  schedule()
}
for (const pick of ['neutral','black'] as const) el(pick).onclick = () => {
  reference = reference===pick ? null : pick
  tell('')
  compare()
}
el('clear').onclick = () => {
  reference=null
  settings.black=0
  settings.neutral=null
  commit()
  compare()
  schedule()
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && reference){ reference=null;compare();tell('') }
})
function reset(initial:Partial<Adjustments>={}) {
  Object.assign(settings,defaults(),initial)
  filter.value=''
  commit()
  refreshEdit()
}
el('reset').onclick=()=>reset()
function fit(){
  const zoom=Math.min(stage.clientWidth/source.width,stage.clientHeight/source.height)
  photo.style.width=Math.max(1,Math.floor(source.width*zoom))+'px'
  photo.style.height=Math.max(1,Math.floor(source.height*zoom))+'px'
}
new ResizeObserver(fit).observe(stage)
function show(image:ImageBitmap|HTMLImageElement,w:number,h:number,name:string,demo=false){
  if(w*h>16_000_000 || Math.max(w,h)>16384) throw Error('Choose an image up to 16 MP and 16,384 pixels per side.')
  const input=document.createElement('canvas')
  input.width=w
  input.height=h
  const ctx=context(input)
  ctx.drawImage(image,0,0)
  const pixels=ctx.getImageData(0,0,w,h)
  input.width=input.height=1
  original=pixels
  demoActive=demo
  edits.length=0
  position=-1
  drag=undefined
  startBins=histogram(pixels.data)
  for (const canvas of [source,result]) { canvas.width=w;canvas.height=h }
  context(source).putImageData(pixels,0,0)
  cursor=[Math.floor(w/2),Math.floor(h/2)]
  el('name').textContent=name
  el('dimensions').textContent=w+' × '+h+(demo?' · Demo':' · Local file')
  view='wipe'
  split.value='48'
  size.value='native'
  fit()
  reset(demo?{temperature:-24,tint:9,contrast:16,saturation:28}:{})
  paint()
  sourceChanged()
}
async function load(input?:File){
  const ticket=++selected
  try {
    if (!input) {
      const art=el<HTMLImageElement>('art')
      await art.decode()
      if (ticket===selected) show(art,art.naturalWidth,art.naturalHeight,'Stillwater',true)
    } else {
      if (!['image/png','image/jpeg','image/webp'].includes(input.type)) return tell('Choose a JPG, PNG or WebP image.')
      const bitmap=await createImageBitmap(input)
      try { if (ticket===selected) show(bitmap,bitmap.width,bitmap.height,input.name) }
      finally { bitmap.close() }
    }
  } catch (error) { if(ticket===selected) failure(error) }
}
el('sample').onclick=()=>void load()
el('open').onclick=()=>file.click()
file.onchange=()=>{ const f=file.files?.[0]; if(f) void load(f);file.value='' }
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault(); const f=e.dataTransfer?.files[0]; if(f&&!dialogs.open)void load(f)}
document.onpaste=e=>{const f=e.clipboardData?.files[0];if(f&&!dialogs.open)void load(f)}
el('info').onclick=()=>dialogs.showModal()
el('close').onclick=()=>dialogs.close()
save.onclick=()=>{
  if(frame) paint()
  if(!adjusted||busy)return
  const token=revision
  const localSize=size.value
  busy=true
  updateSave()
  const {width,height}=outputSize()
  const out=document.createElement('canvas')
  const done=()=>{busy=false;out.width=out.height=1;updateSave()}
  try {
    out.width=width
    out.height=height
    const ctx=context(out)
    ctx.imageSmoothingEnabled=true
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(result,0,0,width,height)
    out.toBlob(blob=>{
      done()
      if(token!==revision || localSize!==size.value)return tell('The edit changed. Save again to export the latest settings.')
      if(!blob)return tell('The browser could not encode this PNG.')
      download(blob,'AuraColor',width,height)
      tell('PNG ready · '+width+' × '+height)
    },'image/png')
  } catch (error) { done(); failure(error) }
}
function download(blob:Blob,prefix:string,width:number,height:number) {
  const url=URL.createObjectURL(blob)
  const link=document.createElement('a')
  link.href=url
  link.download=prefix+'-'+width+'x'+height+'.png'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

{
  const fileCopy=location.protocol==='file:'
  const official='https://auracolor.aunysillyme.dev'
  const origin=fileCopy?official:location.origin
  const destination=new URL('/api/auralume/v1/render',origin)
  el('destination').textContent=destination.host
  const offlineCopy=el<HTMLButtonElement>('saveApp')
  offlineCopy.hidden=fileCopy
  offlineCopy.onclick=()=>{
    const link=document.createElement('a')
    link.href=location.href
    link.download='AuraColor-4K-Community.html'
    link.click()
  }
  // Only the official HTTPS host installs a cache. The single file needs no service worker.
  if(location.origin===official && 'serviceWorker' in navigator){
    void navigator.serviceWorker.register('/sw.js').catch(error=>{
      console.warn(error)
      offlineCopy.textContent='Download a copy to work offline'
    })
  }
  const mode=el<HTMLSelectElement>('engineMode')
  const keep=el<HTMLInputElement>('keepGrade')
  const strength=el<HTMLInputElement>('gradeStrength')
  const hints=new Map([
    ['grade','Correct color at the current size.'],
    ['classic','Resize to 4K, including transparent images.'],
    ['turbo','Resize quickly to 4K with edge protection and transparency.'],
    ['fast','Enlarge opaque photos and artwork to 4K.'],
    ['quality','Enlarge opaque images to 4K with extra detail. This can take several minutes.']
  ])
  const send=el<HTMLButtonElement>('render')
  const cancel=el<HTMLButtonElement>('cancel')
  const status=el('engineStatus')
  function showMonthlyLimit(headers:Headers){
    const template=el<HTMLTemplateElement>('monthlyLimit')
    const notice=document.importNode(template.content,true)
    const reset=new Date(headers.get('X-AuraLume-Reset') ?? '')
    if(reset.getUTCDate()===1 && reset.getTime()%86_400_000===0){
      notice.querySelector('.reset-date')!.textContent=reset.toLocaleDateString('en-US',{
        timeZone:'UTC',month:'long',day:'numeric',year:'numeric'
      })
    }
    status.replaceChildren(notice)
    status.scrollIntoView({block:'nearest'})
  }
  let active:AbortController|undefined
  const connection=el('connection')
  let available=false
  let generation=0
  function controlsState(){
    mode.disabled=keep.disabled=demoActive || !!active
    strength.disabled=mode.disabled || keep.checked
    send.disabled=demoActive || !!active || !navigator.onLine || !available
    cancel.hidden=!active
  }
  function describe(){
    const enlarge=mode.value!=='grade'
    if(!enlarge)keep.checked=false
    el('keepGradeRow').hidden=!enlarge
    const amount=keep.checked?'Off':strength.value+'%'
    strength.setAttribute('aria-valuetext',amount)
    el('gradeAmount').textContent=amount
    el('modeHint').textContent=hints.get(mode.value)??''
    const noGrade=keep.checked || strength.valueAsNumber===0
    for(const option of mode.options){
      if(option.value==='grade')continue
      const name=option.text.replace(/^Grade \+ /,'')
      const text=noGrade?name:'Grade + '+name
      if(text!==option.text)option.text=text
    }
    el('transfer').textContent='Send the full edited image to '+destination.host+
      (noGrade?' without automatic grading.':' for a '+amount+' automatic grade.')+
      ' The filename and original metadata stay local.'
    status.textContent=''
    controlsState()
  }
  mode.onchange=keep.onchange=strength.oninput=describe
  function syncConnection(){
    const check=++generation
    available=!demoActive && navigator.onLine && location.origin!==official
    controlsState()
    connection.textContent=navigator.onLine?(demoActive?'Local':'Online'):'Offline'
    if(demoActive)return
    if(!navigator.onLine){
      active?.abort('offline')
      status.textContent='Use Save PNG offline. Reconnect for AuraLume.'
    } else {
      status.textContent=''
      if(location.origin===official){
        connection.textContent='Checking'
        void fetch('/availability.json',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)})
          .then(async response=>response.ok && (await response.json()).available===true)
          .catch(()=>false).then(ready=>{
            if(check!==generation)return
            available=ready
            connection.textContent=ready?'Online':'Not connected'
            controlsState()
            if(!ready)status.textContent='AuraLume is unavailable. You can still edit and save locally.'
          })
      }
    }
  }
  window.addEventListener('offline',syncConnection)
  window.addEventListener('online',syncConnection)
  sourceChanged=()=>{
    active?.abort('replaced')
    el('onlineControls').hidden=demoActive
    el('demoNote').hidden=!demoActive
    mode.value='grade'
    keep.checked=false
    strength.value='100'
    describe()
    syncConnection()
  }
  cancel.onclick=()=>active?.abort()
  send.onclick=async()=>{
    if(demoActive || active || !navigator.onLine || !available)return
    if(frame) paint()
    if(!adjusted)return
    const {width:w,height:h,data}=adjusted
    const choice=mode.value
    const preserve=choice!=='grade' && keep.checked
    const amount=preserve?100:strength.valueAsNumber
    if(!hints.has(choice) || !Number.isInteger(amount) || amount<0 || amount>100){
      status.textContent='Choose a mode and a whole grade percentage from 0 to 100.'
      return
    }
    const longest=Math.max(w,h)
    if(choice!=='grade' && longest>=3840) {
      status.textContent='This image is already 4K or larger. Choose Auto grade.'
      return
    }
    if(choice==='fast' || choice==='quality') {
      if(longest<960 || Math.min(w,h)<64) {
        status.textContent='Fast and Quality need at least 960 pixels on the long edge and 64 on the short edge. Choose Classic or Turbo.'
        return
      }
      for(let i=3;i<data.length;i+=4) if(data[i]!==255) {
        status.textContent='Choose Classic or Turbo to preserve transparency.'
        return
      }
    }
    const token=revision
    const {width,height}=choice==='grade'?{width:w,height:h}:size4k(w,h)
    const controller=active=new AbortController()
    controlsState()
    status.textContent='Processing this edit with AuraLume…'+(choice==='quality'?' Large photos can take several minutes.':'')
    const timeout=setTimeout(()=>controller.abort('timeout'),renderBudget(w,h,choice)+transferBudget(w,h,choice)+15_000)
    const out=document.createElement('canvas')
    let reached=false
    try {
      const headers=new Headers({'Accept':'application/vnd.auralume.progress-v1','Content-Type':'application/octet-stream',
        'X-Width':String(w),'X-Height':String(h),'X-Mode':choice})
      if(preserve)headers.set('X-Keep-Grade','1')
      if(amount!==100)headers.set('X-Grade-Strength',String(amount))
      const response=await fetch(destination,{
        method:'POST',mode:fileCopy?'cors':'same-origin',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
        signal:controller.signal,
        headers,
        body:data
      })
      reached=true
      connection.textContent='Online'
      if(response.status===429){
        const code=response.headers.get('X-AuraLume-Error')
        if(code==='monthly_limit' || code==='busy' || code==='rate_limit'){
          await response.body?.cancel()
          controller.signal.throwIfAborted()
          // A refusal contains no stale pixels. Keep the actual reason even if a slider moved.
          if(code==='monthly_limit')showMonthlyLimit(response.headers)
          else status.textContent=code==='busy'?'AuraLume is busy. Try again shortly or use Save PNG locally.':
            'Too many requests. Wait a minute before trying again or use Save PNG locally.'
          return
        }
      }
      if(!response.ok) {
        const reason=response.headers.get('content-type')?.startsWith('text/plain') ? await response.text() : ''
        throw Error('HTTP '+response.status+' '+reason)
      }
      for(const key of ['X-Keep-Grade','X-Grade-Strength']){
        if(response.headers.get(key)!==headers.get(key)){
          await response.body?.cancel()
          throw Error('The service did not confirm '+key+'. No file was saved.')
        }
      }
      const pixels=await receiveFrame(response,width,height,percent=>{
        status.textContent=percent?'Rendering with AuraLume · '+percent+'%':'Processing this edit with AuraLume…'
      })
      out.width=width
      out.height=height
      context(out).putImageData(new ImageData(pixels,width,height),0,0)
      const blob=await new Promise<Blob|null>(resolve=>out.toBlob(resolve,'image/png'))
      if(!blob)throw Error('PNG encoding failed.')
      controller.signal.throwIfAborted()
      if(token!==revision) {
        status.textContent='Your edit changed. Send again to export the current version.'
        return
      }
      connection.textContent='Online'
      download(blob,'AuraLume-'+choice,width,height)
      status.textContent='AuraLume PNG ready · '+width+' × '+height
    } catch(error) {
      if(controller.signal.reason==='replaced')return
      if(controller.signal.aborted) status.textContent=controller.signal.reason==='offline'?'Offline. Local export is still available.':controller.signal.reason==='timeout'?'Timed out. Try Fast or Classic.':'Canceled.'
      else {
        console.error(error)
        if(!reached)connection.textContent='Not connected'
        status.textContent='AuraLume failed. '+(error instanceof Error?error.message:String(error))+' Local export is still available.'
      }
    } finally {
      clearTimeout(timeout)
      active=undefined
      controlsState()
      out.width=out.height=1
    }
  }
}
void load()
