/** Receive either one raw frame or progress bytes followed by one raw frame. */
export async function receiveFrame(response:Response,width:number,height:number,progress:(n:number)=>void) {
  const type=response.headers.get('content-type')
  const streamed=type==='application/vnd.auralume.progress-v1'
  const expected=4*width*height
  if ((!streamed && type!=='application/octet-stream') || !response.body ||
      Number(response.headers.get('x-width'))!==width || Number(response.headers.get('x-height'))!==height ||
      (!streamed && response.headers.has('content-length') && Number(response.headers.get('content-length'))!==expected)) {
    await response.body?.cancel()
    throw Error('Unexpected response format.')
  }
  const pixels=new Uint8ClampedArray(expected)
  const reader=response.body.getReader()
  let received=0,started=!streamed
  try {
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      let offset=0
      while(!started && offset<value.length){
        const code=value[offset++]!
        if(code===255) started=true
        else if(code<=100)progress(code)
        else if(code===254) throw Error('The server could not finish this image. Please try again later.')
        else throw Error('Invalid render status.')
      }
      if(started){
        if(received+value.length-offset>expected) throw Error('Unexpected image length.')
        pixels.set(value.subarray(offset),received)
        received+=value.length-offset
      }
    }
    if(!started || received!==expected)throw Error('Incomplete image.')
    return pixels
  } finally {
    await reader.cancel().catch(()=>{})
    reader.releaseLock()
  }
}
