import * as rt from './runtime/ort.wasm.min.mjs'
import {makeAnalyzer} from './inference.mjs'
import {unpack} from './scene-data.mjs'

rt.env.wasm.wasmPaths=new URL('./runtime/',import.meta.url).href
const files=SCENE_FILES
const total=Object.values(files).reduce((sum,file)=>sum+file.bytes,0)
const progress=message=>postMessage({message})
self.onmessage=async({data:{pixels,width,height}})=>{
  try{
    let loaded=0
    const load=async name=>new Uint8Array(await unpack(files[name],undefined,count=>{
      loaded+=count
      progress('Loading scene models · '+Math.round(100*loaded/total)+'%')
    },SCENE_WEIGHTS))
    rt.env.wasm.wasmBinary=await load('wasm')
    const analyze=makeAnalyzer(rt,load)
    const maps=await analyze(pixels,width,height,progress)
    postMessage({maps},[maps.seg.id.buffer,maps.seg.confidence.buffer,maps.depth.values.buffer])
  }catch(error){postMessage({error:error.message,details:String(error.stack||error)})}
}
