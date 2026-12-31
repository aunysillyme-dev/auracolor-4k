import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'

const read=name=>readFileSync(name,'utf8')
const offline=read('dist/AuraColor-4K-Community.html')

test('the unified HTML includes the approved script and MIT notice',()=>{
  const page=offline
  {
    assert(Buffer.byteLength(page)<=256*1024)
    const scripts=[...page.matchAll(/<script>([\s\S]+?)<\/script>/g)]
    assert.equal(scripts.length,1)
    const digest=createHash('sha256').update(scripts[0][1]).digest('base64')
    assert(page.includes("script-src 'sha256-"+digest+"'"))
    assert(page.includes(read('LICENSE').trim()))
    assert.doesNotMatch(page,/<(?:link|iframe)|\bsrc=["'](?!data:)|\.(?:onnx|bin|wasm)\b|InferenceSession/i)
  }
  assert.deepEqual(Object.keys(JSON.parse(read('package.json')).dependencies??{}),[])
  for(const dir of ['src','scripts']) for(const name of readdirSync(dir,{recursive:true})){
    assert(!/\.(?:bin|pt|pth|safetensors|wasm|onnx|npz)$/i.test(name))
  }
})
test('one editor includes explicit opt-in, cacheable shell and no private assets',()=>{
  assert.match(offline,/connect-src 'self' https:\/\/auracolor\.aunysillyme\.com;/)
  assert.match(offline,/\/api\/auralume\/v1\/render/)
  assert.match(offline,/Send the full edited image/)
  assert.match(offline,/id="saveApp"/)
  assert.doesNotMatch(offline,/WebSocket|sendBeacon|XMLHttpRequest|InferenceSession/)
  const sw=read('dist/sw.js')
  assert(!sw.includes('SHELL_VERSION'))
  assert(sw.includes(createHash('sha256').update(offline).digest('hex').slice(0,16)))
  assert(sw.includes("url.pathname!=='/'"))
})
