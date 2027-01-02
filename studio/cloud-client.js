import {savedDemo} from './saved-demo.js'
/* Globals shared with the local editor. Selecting a file never calls this API. */
import { startRegistration, startAuthentication } from '@simplewebauthn/browser'

const modal = $('projectsDialog')
let busy = false

function status(value, error = false) {
  const line = $('cloudStatus')
  line.textContent = value
  line.classList.toggle('error', error)
  line.hidden = !value
}

async function api(path, options) {
  if (!navigator.onLine) throw Error('Connect to use Projects. Local editing and export still work.')
  const response = await fetch('/api/' + path, { cache: 'no-store', ...options })
  if (response.status === 401) state(false)
  const isJSON = response.headers.get('content-type')?.includes('application/json')
  if (!response.ok) {
    const why = isJSON ? (await response.json()).error : await response.text()
    throw Error(why || 'Could not access cloud projects (' + response.status + ').')
  }
  return isJSON ? response.json() : response.blob()
}
const post = (url, body = {}) => api(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
})

function state(known) {
  $('signInPanel').hidden = known !== false
  $('shelf').hidden = known !== true
  if (!known) $('savedList').replaceChildren()
}
async function run(action) {
  if (busy) return
  busy = true
  status('')
  modal.setAttribute('aria-busy','true')
  try { await action() }
  catch (error) {
    status(error.name === 'NotAllowedError' ? 'Passkey sign-in was closed or unavailable. Your image is still open.' : error.message, true)
  } finally {
    busy = false
    modal.removeAttribute('aria-busy')
  }
}

async function identify(kind) {
  if (!window.PublicKeyCredential) throw Error('Open this link in a browser that supports passkeys.')
  const root = 'auth/' + kind
  const optionsJSON = await post(root + '/options')
  const authenticate = kind === 'login' ? startAuthentication : startRegistration
  const proof = await authenticate({ optionsJSON })
  await post(root + '/verify', proof)
  await refresh()
}

async function reopen(project) {
  // Older snapshots predate warm light recovery. Only explicit null means Auto.
  const savedDefaults = { ...defaults(), warm: 0 }
  const settings = { ...savedDefaults, ...project.settings }
  const snapshot = JSON.stringify(settings)
  // Reuse an unchanged open copy, but preserve unsaved adjustments on edited copies.
  const indexOpen = items.findIndex(it => it.projectId === project.id &&
    JSON.stringify({ ...savedDefaults, ...it.settings }) === snapshot)
  if (indexOpen >= 0) {
    modal.close()
    await show(indexOpen)
    return
  }
  status('Opening image…')
  const image = await api('projects/' + project.id + '/image')
  const demoSource = await savedDemo(image)
  const src = URL.createObjectURL(image)
  const index = items.length
  attach({src, demoSource, projectId:project.id, name:project.name, settings, credit:'Cloud project',
    id:project.name.replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,60) || 'auracolor'})
  modal.close()
  await show(index)
}

function row(project) {
  const li = document.createElement('li')
  const title = document.createElement('div')
  const info = document.createElement('small')
  const button = document.createElement('button')
  const erase = document.createElement('button')
  info.textContent = (project.settings.scene ? 'Scene-aware' : project.settings.natural ? 'Natural' : 'Adaptive') + ' · ' +
    new Date(project.createdAt).toLocaleDateString() + ' · ' + (project.bytes / 1048576).toFixed(1) + ' MiB'
  title.append(project.name, info)
  button.textContent = 'Open'
  button.className = 'outline'
  button.onclick = () => run(() => reopen(project))
  erase.textContent = 'Delete'
  erase.onclick = () => run(async () => {
    if (!confirm('Delete “' + project.name + '” and its original image from cloud storage? This cannot be undone.')) return
    await api('projects/' + project.id, {method:'DELETE'})
    await refresh()
    status('Cloud project deleted.')
  })
  li.append(title, button, erase)
  return li
}

async function refresh() {
  const {projects} = await api('projects')
  state(true)
  $('savedCount').textContent = projects.length + ' of 5 projects'
  $('savePanel').hidden = !current
  $('saveProject').disabled = projects.length >= 5
  $('saveProject').textContent = projects.length >= 5 ? 'Storage full · delete a project first' : 'Save project'
  $('savedList').replaceChildren(...projects.map(row))
  $('shelfEmpty').hidden = !!(current || projects.length)
}

async function saveProject() {
  const name = $('projectName').value.trim()
  if (!name) throw Error('Give the project a name.')
  if (!current || !$('loading').hidden) throw Error('Finish opening your image first.')
  const item = items[active]
  const form = new FormData()
  form.set('name', name)
  if (scenePending()) throw Error('Finish scene analysis or select Natural before saving.')
  form.set('settings', JSON.stringify(current.options))
  // Read the original file from this tab, or the site's public demo asset.
  const response = await fetch(item.src)
  if (!response.ok) throw Error('The original image is unavailable. Reopen it and try again.')
  const image = await response.blob()
  if (image.size > 10485760) throw Error('This file is over 10 MiB. Save PNG is still available locally.')
  form.set('image', image, 'original')
  status('Saving project…')
  const {project} = await api('projects', {method:'POST', body:form})
  item.projectId = project.id
  await refresh()
  status('Saved “' + name + '”.')
}

$('projectsButton').onclick = () => run(async () => {
  state(null)
  $('projectName').value = (items[active]?.name || '').replace(/\.(jpe?g|webp|png)$/i,'').slice(0,80)
  modal.showModal()
  status('Opening projects…')
  const {signedIn} = await api('session')
  if (signedIn) await refresh()
  else state(false)
  status('')
})
$('closeProjects').onclick = () => modal.close()
$('signIn').onclick = () => run(() => identify('login'))
$('register').onclick = () => run(() => identify('register'))
$('signOut').onclick = () => run(async () => {
  await post('auth/logout')
  state(false)
  status('Signed out. Use Start over to clear images still open in this tab.')
})
$('saveProject').onclick = () => run(saveProject)
modal.addEventListener('close', () => { state(null); status('') })
