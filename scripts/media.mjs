import {createHash} from 'node:crypto'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import media from '../studio/media.json' with {type:'json'}

const cache = fileURLToPath(new URL('../build/media/', import.meta.url))
export const sha = data => createHash('sha256').update(data).digest('hex')
async function download(name) {
  const asset = new URL(name,'https://auracolor.aunysillyme.dev/')
  const response = await fetch(asset,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(90_000)})
  if (!response.ok || !response.body) throw Error(name+' returned HTTP '+response.status)
  const chunks = []
  let size = 0
  for await (const data of response.body) {
    size += data.length
    if (size > 32 * 1024 * 1024) throw Error('Oversized media file '+name)
    chunks.push(data)
  }
  return Buffer.concat(chunks)
}
async function collect(out,load) {
  for (const [name,digest] of Object.entries(media)) {
    if (!/^(?:quality-v2\/(?:4k\/)?)?[a-z0-9-]+\.(webp|jpg|png|svg)$/.test(name)) throw Error('Unexpected media path '+name)
    const data = await load(name)
    if (sha(data) !== digest) throw Error('Unexpected media content '+name)
    const dest = resolve(out,name)
    await mkdir(dirname(dest),{recursive:true})
    await writeFile(dest,data)
  }
  console.log('Verified',Object.keys(media).length,'media files')
}
export const copyMedia = (out,root = cache) => collect(out,name=>readFile(resolve(root,name)))
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await collect(cache,download)
