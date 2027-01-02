// Register only on secure origins. A failed install never blocks local editing.
;(() => {
  const status = document.getElementById('offlineStatus')
  if (!('serviceWorker' in navigator)) {
    status.textContent = 'Offline reload is unavailable in this browser.'
    return
  }
  navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'}).then(async registration => {
    const worker = registration.installing
    if (worker) worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant') status.textContent = 'Offline update incomplete. Reconnect and reload to retry.'
    })
    await navigator.serviceWorker.ready
    status.textContent = 'Ready for offline use in this browser.'
  }).catch(error => {
    status.textContent = 'Offline setup failed. You can still download the standalone editor.'
    console.error(error)
  })
})()
