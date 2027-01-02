import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const sandbox = {Uint8ClampedArray}
runInNewContext(readFileSync(new URL('../studio/local.js',import.meta.url),'utf8'), sandbox)
const {ColorCheck, NaturalColor, Lighting, Detail} = sandbox
const frame=Uint8ClampedArray.from({length:256*4},(_,i)=>{
  const pixel=i>>2
  return i%4===3 ? pixel : pixel + [16,0,-7][i%4]
})

test('browser-only edits preserve source, alpha, neutral overrides and grayscale',()=>{
  const source=frame.slice()
  const a=ColorCheck.analyze(source,16,16)
  const o={cast:100,blacks:0,saturation:-100,sample:[116,100,93]}
  assert.deepEqual(ColorCheck.apply(source,a,{cast:0,blacks:0}),frame)
  const base=NaturalColor.apply(source,16,16,a,o)
  assert.equal(new Set(base.slice(400,403)).size,1)
  const profile=Lighting.analyze(source,base,16,16)
  assert.equal(Lighting.level(profile,o),0)
  const gray=Lighting.apply(source,base,profile,o)
  const pop=Detail.apply(gray,Detail.prepare(gray,16,16),Detail.pop)
  for(let i=0;i<pop.length;i+=4){
    assert.equal(pop[i+3],source[i+3])
    if(i>0)assert.equal(new Set(pop.slice(i,i+3)).size,1)
  }
  assert.deepEqual(source,frame)
  assert.deepEqual(pop.slice(0,4),frame.slice(0,4))
})

test('adaptive, regional and detail passes are distinct and safe on small inputs',()=>{
  const a=ColorCheck.analyze(frame,16,16)
  const o={cast:100,blacks:100,light:0}
  const regional=NaturalColor.apply(frame,16,16,a,o)
  assert.notDeepEqual(regional,ColorCheck.apply(frame,a,o))
  assert.notDeepEqual(regional,Detail.apply(regional,Detail.prepare(regional,16,16),Detail.pop))
  for(const data of [Uint8ClampedArray.of(0,0,0,0),Uint8ClampedArray.of(255,255,255,255)]){
    const v=ColorCheck.apply(data,ColorCheck.analyze(data,1,1),o)
    assert.deepEqual(Detail.apply(v,Detail.prepare(v,1,1),Detail.pop),data)
  }
})
