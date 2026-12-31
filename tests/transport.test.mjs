import test from 'node:test'
import assert from 'node:assert/strict'
import {receiveFrame} from '../build/transport.js'

function frame(chunks,streamed=true) {
  const type=streamed?'application/vnd.auralume.progress-v1':'application/octet-stream'
  return new Response(new ReadableStream({start(controller){
    for(const c of chunks)controller.enqueue(Uint8Array.from(c))
    controller.close()
  }}),{headers:{'content-type':type,'x-width':'1','x-height':'1'}})
}
test('arbitrary stream splits preserve RGBA including status-like byte values',async()=>{
  const statuses=[]
  const pixels=await receiveFrame(frame([[0],[40,96,255,255],[254,0],[2]]),1,1,v=>statuses.push(v))
  assert.deepEqual(statuses,[0,40,96])
  assert.deepEqual([...pixels],[255,254,0,2])
  assert.deepEqual([...await receiveFrame(frame([[100,255],[45,82]],false),1,1,assert.fail)],[100,255,45,82])
})
test('invalid frames never produce a PNG',async()=>{
  for(const c of [[0],[0,255,2,3],[0,254],[150],[255,1,2,3,4,5]]) await assert.rejects(receiveFrame(frame([c]),1,1,()=>{}))
  await assert.rejects(receiveFrame(frame([[255,1,2,3,4]]),2,1,()=>{}))
})
