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
    settings[key] = slider.valueAsNumber
    el(key+'Value').textContent = slider.value
    schedule()
  }
  label.append(slider)
  el('controls').append(label)
}
for (const plugin of plugins) filter.add(new Option(plugin.name,plugin.id))
filter.onchange = schedule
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
  compare()
  schedule()
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && reference){ reference=null;compare();tell('') }
})
function reset(initial:Partial<Adjustments>={}) {
  Object.assign(settings,defaults(),initial)
  for (const key of Object.keys(controls) as Slider[]) {
    el<HTMLInputElement>(key).value = String(settings[key])
    el(key+'Value').textContent = String(settings[key])
  }
  reference=null
  filter.value=''
  compare()
  schedule()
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
  if(el('engineStatus').querySelector('.monthly-limit')) el('engineStatus').textContent=''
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
  el('transfer').textContent='Send the full edited image to '+destination.host+' for processing in memory. The filename and original metadata stay local.'
  const mode=el<HTMLSelectElement>('engineMode')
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
  mode.onchange=()=>{status.textContent=''}
  let active:AbortController|undefined
  const connection=el('connection')
  let available=true
  let generation=0
  function syncConnection(){
    const check=++generation
    connection.textContent=navigator.onLine?'Online':'Offline'
    send.disabled=!!active || !navigator.onLine
    available=true
    if(!navigator.onLine){
      active?.abort('offline')
      status.textContent='Use Save PNG offline. Reconnect for AuraLume.'
    } else if(!active){
      status.textContent=''
      if(location.origin===official){
        send.disabled=true
        connection.textContent='Checking'
        void fetch('/availability.json',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)})
          .then(async response=>response.ok && (await response.json()).available===true)
          .catch(()=>false).then(ready=>{
            if(check!==generation)return
            available=ready
            connection.textContent=ready?'Online':'Not connected'
            send.disabled=!ready || !!active
            if(!ready)status.textContent='AuraLume is unavailable. You can still edit and save locally.'
          })
      }
    }
  }
  window.addEventListener('offline',syncConnection)
  window.addEventListener('online',syncConnection)
  syncConnection()
  cancel.onclick=()=>active?.abort()
  send.onclick=async()=>{
    if(frame) paint()
    if(!adjusted || active || !navigator.onLine || !available)return
    const {width:w,height:h,data}=adjusted
    const choice=mode.value
    const longest=Math.max(w,h)
    if(choice!=='grade' && longest>=3840) {
      status.textContent='This image is already 4K or larger. Choose Auto grade.'
      return
    }
    if(choice==='fast' || choice==='quality') {
      if(longest<960 || Math.min(w,h)<64) {
        status.textContent='Neural enlargement needs at least 960 pixels on the long edge and 64 on the short edge. Choose Classic.'
        return
      }
      for(let i=3;i<data.length;i+=4) if(data[i]!==255) {
        status.textContent='Choose Classic to preserve transparency.'
        return
      }
    }
    const token=revision
    const {width,height}=choice==='grade'?{width:w,height:h}:size4k(w,h)
    const controller=active=new AbortController()
    send.disabled=mode.disabled=true
    cancel.hidden=false
    status.textContent='Processing this edit with AuraLume…'+(choice==='quality'?' Large photos can take several minutes.':'')
    const timeout=setTimeout(()=>controller.abort('timeout'),renderBudget(w,h,choice)+transferBudget(w,h,choice)+15_000)
    const out=document.createElement('canvas')
    let reached=false
    try {
      const response=await fetch(destination,{
        method:'POST',mode:fileCopy?'cors':'same-origin',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
        signal:controller.signal,
        headers:{'Accept':'application/vnd.auralume.progress-v1','Content-Type':'application/octet-stream','X-Width':String(w),'X-Height':String(h),'X-Mode':choice},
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
      if(controller.signal.aborted) status.textContent=controller.signal.reason==='offline'?'Offline. Local export is still available.':controller.signal.reason==='timeout'?'Timed out. Try Fast or Classic.':'Canceled.'
      else {
        console.error(error)
        if(!reached)connection.textContent='Not connected'
        status.textContent='AuraLume failed. '+(error instanceof Error?error.message:String(error))+' Local export is still available.'
      }
    } finally {
      clearTimeout(timeout)
      active=undefined
      cancel.hidden=true
      mode.disabled=false
      send.disabled=!navigator.onLine || !available
      out.width=out.height=1
    }
  }
}
void load()
