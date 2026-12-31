import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const connected = process.argv.includes('--connected')
const edition = connected ? 'Connected' : 'Community'
const read = file => readFile(file, 'utf8')
const { outputFiles } = await build({
  entryPoints: ['build/editor.js'], platform: 'browser', target: 'es2022',
  define: {CONNECTED:String(connected)}, bundle: true, write: false, minify: true, format: 'iife'
})
const script = outputFiles[0].text.trim()
const digest = createHash('sha256').update(script).digest('base64')
const css = await read('src/editor.css')
const art = Buffer.from(await read('src/demo.svg')).toString('base64')
const license = await read('LICENSE')
let page = (await read('src/page.html'))
  .replace('SCRIPT_HASH', digest)
  .replace('/* STYLES */', () => css)
  .replace('SAMPLE_ART', () => art)
  .replace('/* SCRIPT */', () => script)
  .replace('LICENSE_TEXT', () => license)
if (connected) {
  page = page.replace("connect-src 'none'", "connect-src 'self'")
    .replaceAll('AuraColor 4K Community','AuraColor 4K Connected')
    .replace('<small>Community</small>', '<small>Connected</small>')
    .replace('Processed in this tab · No upload', 'Save PNG processes the image in this tab')
    .replace('This edition runs independently of the separately licensed AuraLume engine.', 'Only Send pixels &amp; save PNG sends the current edit to this host for separately licensed AuraLume processing. Local edits and Save PNG stay in the browser.')
    .replace('<!-- CONNECTOR -->', await read('src/connected.html'))
}
await mkdir('dist', {recursive:true})
await writeFile('dist/AuraColor-4K-'+edition+'.html', page)
console.log(edition+' editor built (' + Buffer.byteLength(page) + ' bytes)')
