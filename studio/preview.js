// Loaded in the editor's classic script. Only the temporary canvas can contain a draft.
// The real canvas, histogram, pixel sampler and export inputs always use native pixels.
const sliderPreview = (() => {
  const layer = document.createElement('canvas')
  layer.id = 'dragPreview'
  layer.setAttribute('aria-hidden','true')
  layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  let thumbnail, draft, final, frame, timer, watchdog, dirty = false, disabled = false
  let revision = 0, running = false, queued = false, initialized = false

  function stopFinal() {
    clearTimeout(timer)
    clearTimeout(watchdog)
    final?.terminate()
    final = null
  }
  function dropDraft() {
    draft?.terminate()
    draft = null
  }
  function cancel() {
    revision++
    if (running) dropDraft()
    dirty = running = queued = initialized = false
    stopFinal()
    cancelAnimationFrame(frame)
    layer.remove()
  }
  function source(input) {
    cancel()
    dropDraft()
    thumbnail = null
    if (!input || disabled || typeof Worker !== 'function') return
    // Reuse the decoded original before the editor releases its scratch canvas.
    // A fixed cap keeps even the largest accepted images cheap to drag.
    const scale = Math.min(1, 352 / Math.max(input.width,input.height))
    const small = document.createElement('canvas')
    small.width = Math.max(1, Math.round(input.width * scale))
    small.height = Math.max(1, Math.round(input.height * scale))
    try {
      const ctx = small.getContext('2d', {willReadFrequently:true})
      ctx.drawImage(input,0,0,small.width,small.height)
      thumbnail = ctx.getImageData(0,0,small.width,small.height)
      // Load the local worker while the first full-resolution view is being painted.
      draft = start(false)
    } catch (error) { fallback(error) }
  }
  function fallback(error) {
    // A blocked or failed worker must not prevent offline editing or saving.
    const repaint = dirty
    disabled = true
    dropDraft()
    cancel()
    console.warn('Using synchronous image previews.',error)
    if (repaint) paint()
  }
  function start(full) {
    const worker = new Worker('PREVIEW_WORKER_PATH',{type:'module'})
    const valid = () => worker === (full ? final : draft)
    worker.onerror = worker.onmessageerror = event => {
      if (valid()) fallback(event.message || event.type)
    }
    worker.onmessage = ({data}) => {
      if (!valid() || !dirty) return
      try {
        if (full) {
          if (data.revision !== revision) return
          // Preserve the old cache layout. Subsequent sync edits can reuse this correction.
          const {state} = data
          state.color = new ImageData(state.color,current.w,current.h)
          if (state.first) state.first = new ImageData(state.first,current.w,current.h)
          Object.assign(current,state,{maps:null})
          const compare = items[active].compare
          if (compare !== 'original') chooseBaseline(compare,false)
          result.getContext('2d').putImageData(new ImageData(current.adj,current.w,current.h),0,0)
          syncRecovery(current)
          plot(current.compareHist,current.afterHist)
          readColor()
          cancel()
        } else {
          running = false
          // Show completed drafts during a long drag, even if another value is waiting.
          if (!layer.isConnected) {
            layer.width = thumbnail.width
            layer.height = thumbnail.height
            result.after(layer)
          }
          layer.getContext('2d').putImageData(data.image,0,0)
          if (queued) requestDraft()
        }
      } catch (error) { fallback(error) }
    }
    return worker
  }
  function input(original) {
    return {original,alg:current.alg,maps:current.options.scene ? current.scene?.maps : null}
  }
  function requestDraft() {
    if (running || !queued) return
    queued = false
    running = true
    try {
      const init = initialized ? null : input(thumbnail)
      draft ??= start(false)
      draft.postMessage({init,options:current.options})
      initialized = true
    } catch (error) { fallback(error) }
  }
  function settle() {
    if (!dirty || final) return
    try {
      // Drop replaceable scratch buffers before cloning a large input. Keep the
      // committed frame, reference and source valid if a sync edit intervenes.
      if (current.w * current.h > 8000000) {
        current.base = current.color = current.maps = null
        current.baseKey = current.colorKey = null
      }
      final = start(true)
      // Structured clone once after the drag. Never transfer a source or editor buffer.
      final.postMessage({init:input(current.original),options:current.options,
        first:items[active].compare==='first',full:true,revision})
      watchdog = setTimeout(() => fallback('Full preview timed out'),30000)
    } catch (error) { fallback(error) }
  }
  function request() {
    if (!thumbnail || disabled) return false
    stopFinal()
    revision++
    dirty = queued = true
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(requestDraft)
    timer = setTimeout(settle,140)
    return true
  }
  function release() {
    if (!dirty || final) return
    // Keyboard auto-repeat emits change per step. Only clone after a short pause.
    clearTimeout(timer)
    timer = setTimeout(settle,55)
  }
  function flush() {
    if (dirty || scheduled) paint()
  }
  return {source,request,release,cancel,flush,get pending(){return dirty}}
})()
