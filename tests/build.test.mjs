import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'

const read=name=>readFileSync(name,'utf8')
const offline=read('dist/AuraColor-4K-Community.html')
const connected=read('dist/AuraColor-4K-Connected.html')
test('small single files include the exact approved script and MIT notice',()=>{
  for(const page of [offline,connected]){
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
test('only the connected variant exposes a same-origin render',()=>{
  assert.match(offline,/connect-src 'none'/)
  assert.doesNotMatch(offline,/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|\/api\/|id="render"/)
  assert.match(connected,/connect-src 'self'/)
  assert.match(connected,/\/api\/auralume\/v1\/render/)
  assert.match(connected,/Send the full edited image/)
})
