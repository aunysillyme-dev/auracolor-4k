// Shared v1 timing contract, in milliseconds. Inputs have passed the frame limits.
export function renderBudget(w:number,h:number,mode:string) {
  if (mode==='turbo') return 180_000
  if (mode!=='fast' && mode!=='quality') return 300_000
  const megapixels=Math.ceil(w*h/1_000_000)
  const perMegapixel=mode==='quality'?120_000:30_000
  return Math.max(300_000,120_000+megapixels*perMegapixel)
}

// A raw input can reach 64 MB. Leave 90 s for cold start and return plus
// 4 s per started MB of combined transfer. This is a deadline, not a retry.
export function transferBudget(w:number,h:number,mode:string) {
  const scale=mode==='grade'?1:3840/Math.max(w,h)
  const bytes=4*(w*h+Math.max(1,Math.round(w*scale))*Math.max(1,Math.round(h*scale)))
  return 90_000+4_000*Math.ceil(bytes/1_000_000)
}
