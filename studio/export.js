// Bundle as a classic IIFE after the main editor. Its lexical globals
// current, scheduled, paint and scenePending describe the visible edit.
import { receiveFrame } from '../src/transport.ts'
import { renderBudget, transferBudget } from '../src/budget.ts'
import { size4k } from '../src/core.ts'

const el = id => document.getElementById(id)
const open = el('export4k'), dialog = el('exportDialog'), save = el('save')
const local = el('local4k'), mode = el('engineMode'), send = el('render')
const demoResult = el('demoResult'), download = el('demoDownload')
// Restored projects carry the verified demo path when the original matches.
function activeDemo() {
  const item = items[active]
  return examples.find(example => example.src === (item?.demoSource || item?.src))
}
const keep = el('keepGrade')
const strength = el('gradeStrength')
const guidance = {
  grade: 'Adjust color at the original size. Lower the strength for a gentler correction.',
  classic: 'A balanced resize for photos, illustrations and transparent images.',
  turbo: 'Quick resizing with edge protection. Preserves transparency.',
  fast: 'One neural pass for detail in photos and artwork.',
  quality: 'Four neural passes for fine detail. Large photos can take several minutes.'
}
const cancel = el('cancel'), connection = el('connection'), status = el('engineStatus')
let pending, probe, available = false

save.before(open)
open.hidden = false
open.disabled = save.disabled
new MutationObserver(() => { open.disabled = save.disabled })
  .observe(save, { attributes: true, attributeFilter: ['disabled'] })
el('destination').textContent = location.host

// A default preview already contains a local correction. Let the automatic
// server grade start from the unmodified source once. Preserve custom edits.
function automatic(frame) {
  return Object.entries(defaults()).every(([key, value]) => frame.options[key] === value)
}

function describeRender() {
  const enlarge = mode.value !== 'grade' && Math.max(current.w, current.h) < 3840
  el('keepGradeRow').hidden = !enlarge
  if (!enlarge) keep.checked = false
  const amount = keep.checked ? 0 : strength.valueAsNumber
  strength.disabled = !!pending || keep.checked
  strength.style.setProperty('--val', strength.value + '%')
  strength.setAttribute('aria-valuetext', keep.checked ? 'Off' : amount + '%')
  el('gradeAmount').value = keep.checked ? 'Off' : amount + '%'
  el('modeHelp').textContent = guidance[mode.value]
  for (const option of mode.options) {
    if (option.value === 'grade') continue
    const name = option.textContent.replace(/^Grade \+ /, '')
    const label = amount === 0 ? name : 'Grade + ' + name
    if (option.textContent !== label) option.textContent = label
  }
  const original = !keep.checked && automatic(current)
  el('pixelSource').textContent = original ? 'the original pixels' : 'your full-resolution edit'
  el('renderAction').textContent = amount === 0
    ? mode.value === 'grade' ? 'without color correction.' : 'to upscale without another color grade.'
    : 'for a ' + amount + '% automatic grade' + (mode.value === 'grade' ? '.' : ' before upscaling.')
  status.textContent = ''
}

function controls() {
  const busy = !!pending
  local.disabled = mode.disabled = keep.disabled = busy
  strength.disabled = busy || keep.checked
  send.disabled = busy || !available || !navigator.onLine || !!activeDemo()
  cancel.hidden = !busy
  send.hidden = busy
}

async function checkAvailability() {
  probe?.abort()
  available = false
  controls()
  const demo = activeDemo()
  demoResult.hidden = !demo
  const connected = document.documentElement.dataset.connected === 'true'
  el('onlineResult').hidden = !!demo || !connected
  if (demo) {
    // The large PNG is fetched only on request, never during shell installation.
    el('demoOffline').hidden = navigator.onLine
    download.download = 'AuraColor-' + demo.id + '-Quality-4K.png'
    download.href = '/quality-v2/4k/' + demo.src.replace(/\.webp$/, '.png')
    download.setAttribute('aria-disabled', String(!navigator.onLine))
    return
  }
  if (!connected) return
  if (!navigator.onLine) {
    if (pending?.online) pending.controller.abort('offline')
    connection.textContent = 'Offline'
    return
  }
  if (location.origin !== 'https://auracolor.aunysillyme.dev') {
    available = true
  } else {
    connection.textContent = 'Checking…'
    const test = probe = new AbortController()
    const timer = setTimeout(() => test.abort('timeout'), 8000)
    try {
      const response = await fetch('/availability.json', {
        credentials: 'omit', cache: 'no-store', redirect: 'error', signal: test.signal
      })
      const ready = response.ok && (await response.json()).available === true
      if (!test.signal.aborted) available = ready
    } catch (error) {
      if (!test.signal.aborted) console.warn(error)
    } finally {
      clearTimeout(timer)
    }
    if (test !== probe || !dialog.open) return
  }
  connection.textContent = available ? 'Online' : 'Unavailable'
  controls()
}

download.onclick = event => {
  if (!navigator.onLine || !activeDemo()) event.preventDefault()
}
open.onclick = () => {
  if (save.disabled || !current || scenePending()) return
  sliderPreview.flush()
  const { w, h } = current
  const { width, height } = size4k(w, h)
  const original = Math.max(w, h) >= 3840
  el('localDimensions').textContent = width + ' × ' + height
  el('standardInfo').textContent = original
    ? 'Already 4K or larger. Keep the full resolution and your edits offline.'
    : 'Resize your edit to a 3,840 px long edge. Works offline.'
  mode.value = original ? 'grade' : 'classic'
  keep.checked = false
  strength.value = '100'
  describeRender()
  dialog.showModal()
  dialog.scrollTop = 0
  void checkAvailability()
}
for (const event of ['online', 'offline']) {
  window.addEventListener(event, () => { if (dialog.open) void checkAvailability() })
}
mode.onchange = keep.onchange = describeRender
strength.oninput = describeRender
cancel.onclick = () => pending?.controller.abort()
function closeDialog() {
  probe?.abort()
  pending?.controller.abort()
  dialog.close()
}
el('closeExport').onclick = closeDialog
dialog.oncancel = closeDialog
dialog.onclick = event => { if (event.target === dialog) closeDialog() }

function monthlyLimit(headers) {
  const notice = el('monthlyLimit').content.cloneNode(true)
  const reset = new Date(headers.get('X-AuraLume-Reset') ?? '')
  if (reset.getUTCDate() === 1 && reset.getTime() % 86_400_000 === 0) {
    notice.querySelector('.reset-date').textContent = reset.toLocaleDateString('en-US', {
      timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric'
    })
  }
  status.replaceChildren(notice)
  status.scrollIntoView({block: 'nearest'})
}

function unsupported({ w, h, adj }, choice) {
  if (w * h > 16_000_000) return 'AuraLume accepts up to 16 megapixels. Save locally to keep your full image.'
  if (choice !== 'grade' && Math.max(w, h) >= 3840) return 'Already 4K or larger. Choose Auto grade.'
  if (choice === 'fast' || choice === 'quality') {
    if (Math.max(w, h) < 960 || Math.min(w, h) < 64) {
      return 'Fast and Quality need at least 960 px on the long edge and 64 on the short edge. Choose Classic or Turbo.'
    }
    for (let i = 3; i < adj.length; i += 4) {
      if (adj[i] !== 255) return 'Choose Classic or Turbo to preserve transparency.'
    }
  }
}

async function render(frame, choice, width, height, signal) {
  const {w,h,adj} = frame
  const keepGrade = choice !== 'grade' && keep.checked
  const amount = keepGrade ? 100 : strength.valueAsNumber
  status.textContent = choice === 'quality' ? 'Rendering with AuraLume. Large photos can take several minutes.' : 'Rendering with AuraLume…'
  const response = await fetch('/api/auralume/v1/render', {
    method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error',
    cache: 'no-store', referrerPolicy: 'no-referrer', signal,
    headers: {
      'Accept': 'application/vnd.auralume.progress-v1', 'Content-Type': 'application/octet-stream',
      'X-Width': String(w), 'X-Height': String(h), 'X-Mode': choice,
      ...(keepGrade ? {'X-Keep-Grade':'1'} : {}),
      ...(amount !== 100 ? {'X-Grade-Strength':String(amount)} : {})
    },
    body: !keepGrade && automatic(frame) ? frame.original.data : adj
  })
  if (response.status === 429) {
    const code = response.headers.get('X-AuraLume-Error')
    if (['monthly_limit', 'busy', 'rate_limit'].includes(code)) {
      await response.body?.cancel()
      signal.throwIfAborted()
      if (code === 'monthly_limit') monthlyLimit(response.headers)
      else status.textContent = code === 'busy'
        ? 'AuraLume is busy. Try again shortly or save locally.'
        : 'Too many requests. Wait a minute or save locally.'
      return
    }
  }
  if (!response.ok) {
    const reason = response.headers.get('content-type')?.startsWith('text/plain') ? await response.text() : ''
    throw Error('HTTP ' + response.status + ' ' + reason)
  }
  if (keepGrade && response.headers.get('X-Keep-Grade') !== '1') {
    await response.body?.cancel()
    throw Error('The renderer did not confirm Keep my grade. No file was saved.')
  }
  if (amount !== 100 && response.headers.get('X-Grade-Strength') !== String(amount)) {
    await response.body?.cancel()
    throw Error('The renderer did not confirm the selected grade strength. No file was saved.')
  }
  let last = -10
  return receiveFrame(response, width, height, percent => {
    if (percent - last < 10 && percent < 100) return
    last = percent
    status.textContent = 'Rendering with AuraLume · ' + percent + '%'
  })
}

async function exportPNG(online) {
  if (!dialog.open || pending || !current || save.disabled || scenePending()) return
  if (online && (activeDemo() || !available || !navigator.onLine)) return
  sliderPreview.flush()
  const frame = current
  const { w, h, adj } = frame
  const choice = online ? mode.value : 'standard'
  const reason = online && unsupported(frame, choice)
  if (reason) {
    status.textContent = reason
    return
  }
  const { width, height } = choice === 'grade' ? { width: w, height: h } : size4k(w, h)
  const controller = new AbortController()
  const { signal } = controller
  pending = { controller, online }
  controls()
  cancel.focus({preventScroll:true})
  const out = document.createElement('canvas')
  const timer = online && setTimeout(() => controller.abort('timeout'),
    renderBudget(w, h, choice) + transferBudget(w, h, choice) + 15_000)
  try {
    const pixels = online && await render(frame, choice, width, height, signal)
    if (online && !pixels) return
    signal.throwIfAborted()
    status.textContent = 'Encoding PNG…'
    out.width = width
    out.height = height
    const ctx = out.getContext('2d')
    if (!ctx) throw Error('Canvas unavailable. Try a smaller image.')
    if (online) ctx.putImageData(new ImageData(pixels, width, height), 0, 0)
    else {
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(el('after'), 0, 0, width, height)
    }
    const blob = await new Promise(resolve => out.toBlob(resolve, 'image/png'))
    signal.throwIfAborted()
    if (!blob) throw Error('The browser could not encode this PNG.')
    if (current !== frame || current.adj !== adj || scheduled || sliderPreview.pending || !dialog.open) {
      status.textContent = 'Your edit changed. Export again to save the latest version.'
      return
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'AuraColor-' + choice + '-' + width + 'x' + height + '.png'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
    status.textContent = 'PNG ready · ' + width + ' × ' + height
  } catch (error) {
    if (signal.aborted) {
      status.textContent = signal.reason === 'offline' ? 'Offline. Local export is still available.'
        : signal.reason === 'timeout' ? 'Timed out. Try again or save locally.' : 'Canceled.'
    } else {
      console.error(error)
      status.textContent = (online ? 'AuraLume failed. ' : 'PNG export failed. ') +
        (error instanceof Error ? error.message : String(error)) +
        (online ? ' Local export is still available.' : '')
    }
  } finally {
    if (timer) clearTimeout(timer)
    out.width = out.height = 1
    const returnFocus = dialog.open && document.activeElement === cancel
    pending = undefined
    controls()
    if (returnFocus) (status.textContent ? status : online ? send : local).focus()
  }
}
local.onclick = () => void exportPNG(false)
send.onclick = () => void exportPNG(true)
