import {build} from 'esbuild'
import {copyFile, mkdir, readFile, rm, writeFile, readdir, stat} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {copyMedia,sha} from './media.mjs'
import {buildScene} from './scene.mjs'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const connected = process.argv.includes('--connected')
const site = 'dist/studio/'
const read = file => readFile('studio/'+file,'utf8')
await rm(site,{force:true,recursive:true})
await mkdir(site+'community',{recursive:true})
await copyMedia(site,process.env.STUDIO_ASSETS)
await buildScene(site,process.env.STUDIO_ASSETS)
for (const file of ['local.js','boot.js','brand.css','export.css','editor.css','site.css','projects.css','_headers'])
  await copyFile('studio/'+file,site+file)
await copyFile('node_modules/@simplewebauthn/browser/LICENSE.md',site+'webauthn-license.txt')
await copyFile('dist/AuraColor-4K-Community.html',site+'community/index.html')
await copyFile('LICENSE',site+'community/LICENSE.txt')
await writeFile(site+'availability.json',JSON.stringify({available:connected})+'\n')

const html = (await read('index.html'))
  .replace('STUDIO_CONNECTED',String(connected))
  .replace(' STUDIO_PROJECTS',connected?'':' hidden')
  .replace('STUDIO_PRIVACY',connected?'Local unless you save a project or use AuraLume.':'Your edits and exports stay on this device.')
  .replace('STUDIO_EXPORT_HELP',connected?
    'Use <b>4K</b> for a standard resize on this device or choose an AuraLume mode for your uploads. <b>Send pixels &amp; save PNG</b> sends the edited pixels for private processing. <b>Save project</b> stores the original file and settings in your account.':
    'Use <b>4K</b> for a standard resize on this device. Editing and PNG export run in your browser.')
  .replace('<!-- PROJECTS_SCRIPT -->',connected?'<script src="cloud.js"></script>':'')
if (html.includes('STUDIO_')) throw Error('Unresolved template variable')
await writeFile(site+'index.html',html)

// A tab opened before an offline upgrade must keep its matching preview code.
const worker = await build({
  stdin:{contents:await read('preview-worker.js'),resolveDir:resolve(site),sourcefile:'preview-worker.js'},
  platform:'browser',bundle:true,format:'esm',target:'es2022',write:false,metafile:true
})
for (const input of Object.keys(worker.metafile.inputs)) {
  if (![site+'preview-worker.js',site+'local.js',site+'scene-client.js'].includes(input))
    throw Error('Unexpected preview input '+input)
}
const script = worker.outputFiles[0].contents
const workerPath = 'preview/'+sha(script)+'.js'
await mkdir(site+'preview',{recursive:true})
await writeFile(site+workerPath,script)
const editor = (await read('editor.js')).replace('// BROWSER_PREVIEW',await read('preview.js'))
  .replace('// EDIT_HISTORY',await read('history.js')).replace('PREVIEW_WORKER_PATH',workerPath)
await writeFile(site+'editor.js',editor)

// A project can have any name. Recognize saved demo originals by size and digest.
const demoFiles = {}
for (const name of (await readdir(site)).filter(name=>/^[a-z]+\.webp$/.test(name))) {
  const bytes = await readFile(site+name)
  demoFiles[bytes.length] ??= {}
  demoFiles[bytes.length][sha(bytes)] = name
}
const entries = [['export','studio/export.js']]
if (connected) entries.push(['cloud','studio/cloud-client.js'])
for (const [file,sourcePath] of entries) {
  const bundle = await build({bundle:true,format:'iife',platform:'browser',target:'es2022',legalComments:'eof',
    define:{DEMO_SOURCES:JSON.stringify(demoFiles)},metafile:true,entryPoints:[sourcePath],outfile:site+file+'.js'})
  for (const path of Object.keys(bundle.metafile.inputs)) {
    if (path !== '<define:DEMO_SOURCES>' && !/^(node_modules\/@simplewebauthn\/browser\/|src\/(core|budget|transport)\.ts$|studio\/(export|cloud-client|saved-demo)\.js$)/.test(path))
      throw Error('Unexpected browser source '+path)
  }
}

const output = {}
for (const name of (await readdir(site,{recursive:true})).sort()) {
  const path = name.replaceAll('\\','/')
  if ((await stat(site+name)).isFile())
    output[path] = sha(await readFile(site+name))
}
const template = await read('sw.js')
const paths = Object.keys(output).filter(file=>!file.startsWith('quality-v2/4k/') && !['_headers','availability.json','auracolor-share.png'].includes(file))
  .map(file=>'/'+file.replace(/(^|\/)index\.html$/,'$1'))
const optional = path=>path.startsWith('/scene-models/')
const sw = template.replace('SHELL_PATHS',JSON.stringify(paths.filter(path=>!optional(path))))
  .replace('MODEL_PATHS',JSON.stringify(paths.filter(optional)))
  .replace('STUDIO_VERSION',sha(template+JSON.stringify(output)).slice(0,20))
await writeFile(site+'sw.js',sw)
console.log('Built',connected?'connected':'local','editor in',site,'with',paths.filter(optional).length,'on-demand model parts')
