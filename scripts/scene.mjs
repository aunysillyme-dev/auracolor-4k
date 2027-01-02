// Only the explicit fetch command contacts the public site. The build is local.
import { gunzipSync } from 'node:zlib'
import { dynamicMaskShape } from '../studio/scene/mask-shape.mjs'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import manifest from '../studio/scene/assets.json' with { type: 'json' }

const source = fileURLToPath(new URL('../studio/scene/', import.meta.url))
const cache = fileURLToPath(new URL('../build/scene-assets/', import.meta.url))
const { demos, files, companions, bundles } = manifest
const blockSize = 8 * 1024 * 1024

// The filename of each compressed part is its SHA-256. Preserve manifest order
// when defining the complete gzip streams used by the browser.
function* assets() {
  for (const [name, pin] of Object.entries(companions)) {
    if (!/^(runtime\/[\w.-]+\.mjs|scene-licenses\/[\w.-]+\.txt)$/.test(name)) {
      throw Error('Unexpected scene support file ' + name)
    }
    yield [name, pin]
  }
  for (const [folder, group] of [['scene-assets', demos], ['scene-models', files]]) {
    for (const file of Object.values(group)) {
      let left = file.bytes
      for (const part of file.parts) {
        if (!/^[a-f0-9]{64}\.bin$/.test(part) || left <= 0) throw Error('Invalid scene part ' + part)
        const bytes = Math.min(blockSize, left)
        yield [folder + '/' + part, { bytes, digest: part.slice(0, 64) }]
        left -= bytes
      }
      if (left !== 0) throw Error('Missing scene parts in ' + folder)
    }
  }
}

function checked(name, data, { bytes, digest }) {
  if (bytes !== undefined && data.length !== bytes) {
    throw Error(name + ' has ' + data.length + ' bytes, expected ' + bytes)
  }
  const actual = createHash('sha256').update(data).digest('hex')
  if (actual !== digest) throw Error(name + ' SHA-256 ' + actual + ', expected ' + digest)
  return data
}

async function save(root, name, data) {
  const path = join(root, name)
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, data)
}

async function acquire(root = cache) {
  for (const [name, pin] of assets()) {
    const url = new URL(name, 'https://auracolor.aunysillyme.dev/')
    const response = await fetch(url, {
      redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(90_000)
    })
    if (!response.ok || !response.body) throw Error(name + ' returned HTTP ' + response.status)
    const data = Buffer.alloc(pin.bytes)
    let size = 0
    for await (const chunk of response.body) {
      if (size + chunk.length > pin.bytes) throw Error('Oversized scene file ' + name)
      data.set(chunk, size)
      size += chunk.length
    }
    await save(root, name, checked(name, data.subarray(0, size), pin))
    console.log('Verified', name)
  }
}

export async function buildScene(out, assetsRoot = cache) {
  for (const [name, pin] of assets()) {
    const data = await readFile(join(assetsRoot, name))
    await save(out, name, checked(name, data, pin))
  }
  const options = { bundle: true, format: 'esm', target: 'es2022', minify: true, platform: 'browser' }
  await build({
    ...options, entryPoints: [join(source, 'scene-worker.mjs')], outfile: join(out, 'scene-worker.js'),
    external: ['./runtime/*'],
    define: { SCENE_FILES: JSON.stringify(files), SCENE_WEIGHTS: JSON.stringify('./scene-models/') }
  })
  await build({
    ...options, entryPoints: [join(source, 'scene-client.mjs')], outfile: join(out, 'scene-client.js'),
    define: { SCENE_DEMOS: JSON.stringify(demos) }
  })
}

// Source edits may legitimately change the output JS. Check exact release
// parity separately so contributors can still run their own builds.
async function verify(out) {
  for (const [name, pin] of assets()) checked(name, await readFile(join(out, name)), pin)
  // Reproduce the browser normalization and compare with a model serialized
  // independently by ONNX. This checks every byte, including all weights.
  const packed = await Promise.all(files.seg.parts.map(name=>readFile(join(out,'scene-models',name))))
  const decoded = checked('DETR',gunzipSync(Buffer.concat(packed)),{digest:files.seg.digest})
  checked('DETR dynamic masks',dynamicMaskShape(decoded,files.seg.digest),{
    bytes:86_559_022,digest:'b5fa385c39af4c4edf27e94a6151ab7c3498ad84cb8c9eefdceac53b6be654a2'
  })
  for (const [name, digest] of Object.entries(bundles)) {
    checked(name, await readFile(join(out, name)), { digest })
  }
  console.log('Verified scene assets and bundles')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, path, root, ...extra] = process.argv.slice(2)
  if (command === 'fetch' && root === undefined) await acquire(path)
  else if (command === 'build' && path && extra.length === 0) await buildScene(path, root)
  else if (command === 'verify' && path && root === undefined) await verify(path)
  else throw Error('Usage: node scripts/scene.mjs fetch [assets] | build output [assets] | verify output')
}
