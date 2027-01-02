import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { transform } from 'esbuild'

const origin = 'https://color.example'
const controls = { natural: true, cast: 99, blacks: 123, light: -9, sharp: 40, depth: 22,
  sample: [243.7, 232.1, 255], anchor: 12.503 }
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')

test('reopening a legacy project preserves its look and distinguishes Auto from manual zero', async () => {
  const source = readFileSync(new URL('../studio/cloud-client.js', import.meta.url), 'utf8')
  const { code } = await transform(source, { format: 'cjs' })
  const items = [], shown = []
  const client = {
    navigator: {onLine:true},
    require: () => ({savedDemo:async()=>undefined}),
    $: () => ({ close() {}, addEventListener() {}, classList: { toggle() {} } }),
    defaults: () => ({ ...controls, saturation: 0, warm: null }),
    items, attach: item => items.push(item), show: index => shown.push(index),
    fetch: async () => new Response(png), URL: { createObjectURL: () => 'blob:local' },
  }
  runInNewContext(code, client)
  const legacy = { id: 'older', name: 'Older', settings: controls }
  await client.reopen(legacy)
  assert.equal(items[0].settings.warm, 0)
  assert.equal(items[0].settings.saturation, 0)
  await client.reopen(legacy)
  items[0].settings.warm = null
  await client.reopen(legacy)
  assert.equal(items[0].settings.warm, null)
  assert.equal(items[1].settings.warm, 0)
  const auto = { id: 'newer', name: 'Newer', settings: { ...controls, warm: null, saturation: 24 } }
  await client.reopen(auto)
  assert.equal(items[2].settings.warm, null)
  assert.equal(items[2].settings.saturation, 24)
  await client.reopen(auto)
  items[2].settings.saturation = 0
  await client.reopen(auto)
  assert.equal(items[2].settings.saturation, 0)
  assert.equal(items[3].settings.saturation, 24)
  assert.deepEqual(shown, [0, 0, 1, 2, 2, 3])
})
