// Shared v1 timing contract, in milliseconds. Inputs have passed the frame limits.
export function renderBudget(w:number,h:number,mode:string) {
  if (mode!=='fast' && mode!=='quality') return 300_000
  const megapixels=Math.ceil(w*h/1_000_000)
  const perMegapixel=mode==='quality'?120_000:30_000
  return Math.max(300_000,120_000+megapixels*perMegapixel)
}
