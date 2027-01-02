// The pinned editor calls record at sync, after changing its JSON settings.
// Each open item owns its history. No source images or frame buffers are retained.
const editHistory = (() => {
  const histories = new WeakMap()
  const undo = $('undo'), redo = $('redo')
  const limit = 50

  function refresh(state) {
    const changed = state.draft != null && state.draft !== state.present
    undo.disabled = !changed && !state.past.length
    redo.disabled = changed || !state.future.length
  }

  function commit(state, next) {
    if (state.present === next) return
    state.past.push(state.present)
    if (state.past.length > limit) state.past.shift()
    state.present = next
    state.future.length = 0
  }

  function finish() {
    const state = histories.get(items[active])
    if (state?.draft == null) return
    commit(state, state.draft)
    state.draft = state.slider = null
    refresh(state)
  }

  function record(slider) {
    const item = items[active]
    const next = JSON.stringify(current.options)
    let state = histories.get(item)
    if (!state) {
      state = {past:[], present:next, future:[]}
      histories.set(item, state)
    } else if (slider) {
      // A drag is one change. Dragging back to the starting point also preserves redo.
      if (slider !== state.slider) finish()
      state.slider = slider
      state.draft = next
    } else if (next !== state.draft) {
      finish()
      commit(state, next)
    }
    refresh(state)
  }

  // An analysis error is a fallback, not an edit. Do not replay a failed
  // Scene-aware selection when the user tries to undo the previous correction.
  function sceneFailed() {
    finish()
    const state = histories.get(items[active])
    if (!state) return
    const fallback = JSON.stringify(current.options)
    state.present = fallback
    if (state.past.at(-1) === fallback) state.past.pop()
    refresh(state)
  }

  function move(forward) {
    if (!current || !$('loading').hidden || document.querySelector('dialog[open]')) return
    finish()
    const state = histories.get(items[active])
    if (!state) return
    const from = forward ? state.future : state.past
    if (!from.length) return
    const to = forward ? state.past : state.future
    to.push(state.present)
    state.present = from.pop()
    current.options = items[active].settings = JSON.parse(state.present)
    if (!current.options.scene) {
      current.analysis?.abort()
      current.analysis = null
    }
    setTool('')
    sync()
    paint()
    if (scenePending()) startScene()
    $('historyStatus').textContent = (forward ? 'Redone' : 'Undone') + '. ' +
      state.past.length + ' edits available to undo.'
  }

  for (const id of controls) {
    for (const event of ['change','blur','pointercancel']) $(id).addEventListener(event, finish)
  }
  undo.onclick = () => move(false)
  redo.onclick = () => move(true)
  document.addEventListener('keydown', event => {
    if (!current || event.defaultPrevented || event.altKey || event.isComposing ||
        !(event.metaKey || event.ctrlKey) || document.querySelector('dialog[open]') ||
        event.target.isContentEditable || event.target.closest('textarea,select,input:not([type=range]):not([type=checkbox])')) return
    const key = event.key.toLowerCase()
    if (key !== 'z' && !(key === 'y' && event.ctrlKey && !event.shiftKey)) return
    event.preventDefault()
    move(event.shiftKey || key === 'y')
  })
  return {record, finish, sceneFailed}
})()
