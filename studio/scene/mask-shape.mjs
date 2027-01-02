// The pinned DETR FP16 export declares two static
// 16px mask axes. Clear those two dim_value fields on the output and its
// pre-Cast value. This is the in-place equivalent of ONNX ClearField on both
// dimensions. See docs/SCENE.md for the independent serialization check.
const source = 'afd9f02d864302d690356fd4bfcb2feed2397a1190bf46a7306cb430464d734a'

// Offsets are specific to the verified protobuf. Edit the later record first
// so the earlier offset stays valid. All affected length varints keep their
// original widths. Only the final 172 KB of the model need to move.
const records = [
  {start:86_557_734, field:0x6a, name:'graph_output_cast_2', type:10},
  {start:86_387_632, field:0x62, name:'pred_masks', type:1}
]
function expectBytes(bytes,start,expected) {
  if (!expected.every((v,i)=>bytes[start+i]===v)) throw Error('Unexpected DETR mask metadata')
}

// Only call after unpack() has verified both the packed parts and model hash.
// The returned view shares the worker-owned buffer. The offline cache holds
// the original compressed files, so an update requires no model download.
export function dynamicMaskShape(bytes,verifiedDigest) {
  if (verifiedDigest!==source || bytes.length!==86_559_030)
    throw Error('Review the mask dimensions for this DETR export')
  expectBytes(bytes,18,[0x3a,0x9b,0x92,0xa3,0x29]) // ModelProto.graph
  for (const {start,field,name,type} of records) {
    const end=start+2+45+2+name.length
    expectBytes(bytes,start,[field,end-start-2,10,name.length,...new TextEncoder().encode(name),
      18,43,10,41,8,type,18,37])
    expectBytes(bytes,end-8,[10,2,8,16,10,2,8,16])
  }
  let length=bytes.length
  for (const {start,name} of records) {
    const type=start+4+name.length
    const end=start+2+bytes[start+1]
    // Keep two anonymous, independent dimensions and the original tensor rank.
    bytes.set([10,0,10,0],end-8)
    bytes.copyWithin(end-4,end,length)
    // ValueInfoProto, TypeProto, tensor type and shape each shrink by four.
    for (const at of [start+1,type+1,type+3,type+7]) bytes[at]-=4
    length-=4
  }
  bytes[19]-=8 // graph length loses four bytes per record
  return bytes.subarray(0,length)
}
