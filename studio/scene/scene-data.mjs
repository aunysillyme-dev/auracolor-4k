// Public, content-addressed assets only. Never put original pixels in a request.
export async function unpack(file,signal,onPart=()=>{},base="./scene-assets/"){
  const packed=new Uint8Array(file.bytes)
  let offset=0
  for(const part of file.parts){
    const response=await fetch(new URL(base+part,import.meta.url),{signal,credentials:'omit',referrerPolicy:'no-referrer'})
    if(!response.ok)throw Error('Scene data unavailable (HTTP '+response.status+').')
    const bytes=new Uint8Array(await response.arrayBuffer())
    if(await digest(bytes)!==part.slice(0,64))throw Error('Incomplete scene data. Reload to try again.')
    packed.set(bytes,offset)
    offset+=bytes.length
    onPart(bytes.length)
  }
  if(offset!==file.bytes)throw Error('Scene data length mismatch.')
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const decoded=await new Response(stream).arrayBuffer()
  if(file.digest&&await digest(decoded)!==file.digest)throw Error('Scene model integrity check failed.')
  return decoded
}
async function digest(bytes){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')
}

export function decodeDemo(buffer){
  const start=new DataView(buffer).getUint32(0,true)
  const header=new TextDecoder().decode(new Uint8Array(buffer,4,start-4))
  const [w,h,x,y,found]=JSON.parse(header)
  const n=w*h
  if(!n||!x||!y||buffer.byteLength!==start+n*5+x*y*4)throw Error('Scene map dimensions do not match.')
  return {seg:{width:w,height:h,found,id:new Uint8Array(buffer,start,n),
    confidence:new Float32Array(buffer,start+n,n)},
    depth:{width:x,height:y,values:new Float32Array(buffer,start+5*n,x*y)}}
}
