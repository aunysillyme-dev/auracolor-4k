import {unpack,decodeDemo} from './scene-data.mjs'
export {render} from './render.mjs'
const demos=SCENE_DEMOS

export async function analyze({original,w,h},demo,signal,progress){
  signal.throwIfAborted()
  if(demo&&Object.hasOwn(demos,demo)){
    progress('Loading demo scene…')
    return decodeDemo(await unpack(demos[demo],signal))
  }
  progress('Starting local analysis…')
  const worker=new Worker(new URL('./scene-worker.js',import.meta.url),{type:'module'})
  try{
    return await new Promise((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
      worker.onerror=event=>reject(Error(event.message||'Browser could not start local scene analysis.'))
      worker.onmessage=({data})=>{
        if(data.error){console.error(data.details);reject(Error(data.error))}
        else if(data.maps)resolve(data.maps)
        else progress(data.message)
      }
      const pixels=original.data.slice()
      worker.postMessage({pixels,width:w,height:h},[pixels.buffer])
    })
  }finally{worker.terminate()}
}
