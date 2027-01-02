// The preview worker uses the same color, scene and detail operators as the editor.
// No network requests, DOM, export logic or private renderer assets.
import './local.js'
import {render} from './scene-client.js'

const hasDetail=o=>o.sharp>0||o.depth>0

function histogram(d){
  const hist=new Uint32Array(256)
  for(let i=0;i<d.length;i+=4)if(d[i+3]>=100)hist[Math.round(ColorCheck.Y(d[i],d[i+1],d[i+2]))]++
  return hist
}

function finish(c,base,profile){
  return Lighting.apply(c.original.data,base,profile,c.options)
}
function colorOnly(c){
  const o=c.options
  const scene=o.scene&&c.scene
  const key=JSON.stringify([o.natural,!!scene,scene&&o.preserveLighting,o.cast,o.blacks,o.light,o.anchor,o.sample])
  if(key!==c.baseKey){
    let pixels=o.natural ? NaturalColor.apply(c.original.data,c.w,c.h,c.alg,o) : ColorCheck.apply(c.original.data,c.alg,o)
    if(scene)pixels=scene.render({pixels:c.original.data,base:pixels,width:c.w,height:c.h,
      texture:Detail.prepare(pixels,c.w,c.h),maps:scene.maps},o.preserveLighting,o)
    c.base=pixels
    c.profile=Lighting.analyze(c.original.data,pixels,c.w,c.h,scene?.maps?.seg)
    c.baseKey=key
    c.colorKey=null
  }
  const colorKey=JSON.stringify([o.saturation,o.warm])
  if(colorKey!==c.colorKey){
    c.maps=null
    c.color=new ImageData(finish(c,c.base,c.profile),c.w,c.h)
    c.colorHist=histogram(c.color.data)
    c.colorKey=colorKey

  }
  return c.color
}

function firstPass(c,first,baselineKey){
  if(first&&c.firstKey!==baselineKey){
    const o=c.options
    const sourceKey=JSON.stringify([o.scene,o.natural,o.cast,o.blacks,o.light,o.anchor,o.sample])
    if(c.reference?.key!==sourceKey){
      const data=o.scene?NaturalColor.apply(c.original.data,c.w,c.h,c.alg,o)
        :ColorCheck.apply(c.original.data,c.alg,o.natural?o:{firstPass:true})
      c.reference={key:sourceKey,data,profile:Lighting.analyze(c.original.data,data,c.w,c.h)}
    }
    let base=finish(c,c.reference.data,c.reference.profile)
    if(c.options.natural&&hasDetail(c.options))base=Detail.apply(base,Detail.prepare(base,c.w,c.h),c.options)
    c.first=new ImageData(base,c.w,c.h)
    c.firstHist=histogram(c.first.data)
    c.firstKey=baselineKey
  }else if(!first){
    c.first=c.firstHist=c.firstKey=c.reference=null
  }

}
function detailed(current,color){
  const {w,h,options}=current

  let adj=color.data
  if(hasDetail(options)){
    current.maps??=Detail.prepare(adj,w,h)
    adj=Detail.apply(adj,current.maps,options)
  }

  return adj
}

let state
self.onmessage = ({data:{init,options,first,full,revision}}) => {
  if (init) {
    const {original,alg,maps} = init
    state = {original,alg,w:original.width,h:original.height,scene:maps && {maps,render}}
  }
  const c = state
  c.options = options
  const color = colorOnly(c)
  const adj = detailed(c,color)
  if (!full) {
    // Even a no-op may alias the cached source. Keep the worker's buffers intact.
    self.postMessage({image:new ImageData(adj,c.w,c.h)})
    return
  }

  if (first) firstPass(c,first,JSON.stringify(options))
  const output = {adj,base:c.base,baseKey:c.baseKey,profile:c.profile,color:color.data,colorKey:c.colorKey,
    colorHist:c.colorHist,afterHist:adj===color.data ? c.colorHist : histogram(adj)}
  const transfer = new Set([adj.buffer,c.base.buffer,color.data.buffer])
  if (first) {
    Object.assign(output,{first:c.first.data,firstHist:c.firstHist,firstKey:c.firstKey})
    transfer.add(c.first.data.buffer)
  }
  self.postMessage({state:output,revision},[...transfer])
}
