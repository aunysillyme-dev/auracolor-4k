import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const read = file => readFile(file, 'utf8')
const { outputFiles } = await build({
  entryPoints: ['build/editor.js'], platform: 'browser', target: 'es2022',
  bundle: true, write: false, minify: true, format: 'iife'
})
const script = outputFiles[0].text.trim()
const digest = createHash('sha256').update(script).digest('base64')
const css = await read('src/editor.css')
const art = Buffer.from(await read('src/demo.svg')).toString('base64')
const license = await read('LICENSE')
const page = (await read('src/page.html'))
  .replace('SCRIPT_HASH', digest)
  .replace('/* STYLES */', () => css)
  .replace('SAMPLE_ART', () => art)
  .replace('/* SCRIPT */', () => script)
  .replace('LICENSE_TEXT', () => license)
  .replace('<!-- CONNECTOR -->', await read('src/connected.html'))
await mkdir('dist',{recursive:true})
await writeFile('dist/AuraColor-4K-Community.html',page)
await writeFile('dist/sw.js',(await read('src/sw.js')).replace('SHELL_VERSION',createHash('sha256').update(page).digest('hex').slice(0,16)))
console.log('AuraColor 4K Community built ('+Buffer.byteLength(page)+' bytes)')
