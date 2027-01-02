import {labels} from './labels.mjs'

// Public ONNX exports used to generate the compressed model parts.
export const weights = {
  seg: {
    size: 86559030,
    url: 'https://huggingface.co/Xenova/detr-resnet-50-panoptic/resolve/ea24b2d4e0bfae31f0a1299ba3fb892a2df064de/onnx/model_fp16.onnx',
    sha: 'afd9f02d864302d690356fd4bfcb2feed2397a1190bf46a7306cb430464d734a'
  },
  depth: {
    size: 19126267,
    url: 'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model_q4f16.onnx',
    sha: 'eca72971aea64216d767c70c534160de53b5435b588d362bac6dbd5a73f9bf1e'
  }
}
const clamp=x=>Math.min(1,Math.max(0,x))

// Downsample only model inputs. Keep both axes aligned to model strides.
function prepare(rt,src,w,h,side,stride) {
  const dim=n=>Math.max(stride,Math.round(n*side/Math.max(w,h)/stride)*stride)
  const width=dim(w), height=dim(h), plane=width*height
  const data=new Float32Array(3*plane)
  const mean=[.485,.456,.406], deviation=[.229,.224,.225]
  for(let v=0,i=0;v<height;v++){
    const y=Math.max(0,(v+.5)*h/height-.5), row=Math.floor(y), fy=y-row
    const dy=row+1<h?4*w:0
    for(let u=0;u<width;u++,i++){
      const x=Math.max(0,(u+.5)*w/width-.5), col=Math.floor(x), fx=x-col
      const dx=col+1<w?4:0, offset=4*(w*row+col)
      for(let c=0;c<3;c++){
        const opaque=j=>127+(src[j+c]-127)*src[j+3]/255
        const a=opaque(offset)*(1-fx)+opaque(offset+dx)*fx
        const b=opaque(offset+dy)*(1-fx)+opaque(offset+dy+dx)*fx
        data[i+plane*c]=((a*(1-fy)+b*fy)/255-mean[c])/deviation[c]
      }
    }
  }
  return new rt.Tensor('float32',data,[1,3,height,width])
}

export function segment({logits,pred_masks:masks}){
  const [batch,count,height,width]=masks.dims
  const n=width*height, classes=logits.dims[2]
  if(batch!==1||logits.dims[0]!==1||count!==logits.dims[1]||classes!==251||width<1||height<1||
    masks.data.length!==n*count||logits.data.length!==count*classes||!logits.data.every(Number.isFinite)||
    !masks.data.every(Number.isFinite))
    throw Error('Unexpected DETR output dimensions')
  const id=new Uint8Array(n), confidence=new Float32Array(n), second=new Float32Array(n)
  const q=logits.data
  for(let k=0;k<count;k++){
    const base=k*classes
    let label=0
    for(let c=1;c<classes;c++)if(q[base+c]>q[base+label])label=c
    if(!labels[label])continue // background, unused COCO slot or no-object
    let sum=0
    for(let c=0;c<classes;c++)sum+=Math.exp(q[base+c]-q[base+label])
    const chance=1/sum
    if(chance<.5)continue
    for(let p=0;p<n;p++){
      const score=chance/(1+Math.exp(-masks.data[k*n+p]))
      if(score>confidence[p]){
        if(id[p]!==label)second[p]=confidence[p]
        confidence[p]=score
        id[p]=label
      }else if(id[p]!==label&&score>second[p])second[p]=score
    }
  }
  const coverage={}
  for(let p=0;p<n;p++){
    const score=confidence[p]
    confidence[p]=clamp((score-.24)/.57)*(.45+.55*clamp((score-second[p])/.28))
    if(!confidence[p])id[p]=0
    if(confidence[p]>.42)coverage[id[p]]=(coverage[id[p]]||0)+1
  }
  const found=Object.entries(coverage).filter(([,count])=>count>=n*.001)
    .sort((a,b)=>b[1]-a[1]).map(([idx])=>labels[idx])
  return {id,confidence,width,height,found}
}

// Relative inverse depth. Discard extreme predictions before normalizing.
export function distanceMap({predicted_depth:t}){
  const [batch,height,width]=t.dims, values=t.data.slice()
  if(batch!==1||width<1||height<1||width*height!==values.length||!values.every(Number.isFinite))throw Error('Invalid depth map')
  const ordered=values.slice().sort()
  const lo=ordered[Math.floor(.02*values.length)],hi=ordered[Math.floor(.98*values.length)]
  const flat=hi-lo<Math.max(.0001,.02*Math.abs(hi))
  for(let i=0;i<values.length;i++)values[i]=flat?.5:clamp((values[i]-lo)/(hi-lo))
  return {values,width,height}
}

export function makeAnalyzer(rt,load) {
  rt.env.wasm.numThreads=1
  return async function analyze(src,w,h,progress=()=>{}){
    if(w<1||h<1||src.length!==w*h*4)throw Error('Invalid RGBA image dimensions')
    const maps={}
    for(const name of ['seg','depth']){
      progress(name==='seg'?'Recognizing objects…':'Estimating relative depth…')
      const bytes=await load(name)
      const session=await rt.InferenceSession.create(bytes,{executionProviders:['wasm']})
      try{
        const seg=name==='seg'
        const feeds={pixel_values:prepare(rt,src,w,h,seg?640:392,seg?32:14)}
        // This export uses a static 64 x 64 attention mask. The entire input is
        // valid (no padding). The predicted mask dimensions are dynamic.
        if(seg)feeds.pixel_mask=new rt.Tensor('int64',new BigInt64Array(64*64).fill(1n),[1,64,64])
        const out=await session.run(feeds)
        try{ maps[name]=seg?segment(out):distanceMap(out) }
        finally{for(const tensor of Object.values(out))tensor.dispose()}
      }finally{await session.release()}
    }
    return maps
  }
}
