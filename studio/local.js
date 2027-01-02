// Browser-only adjustments. All passes read straight sRGB and leave their input intact.
;(() => {
  'use strict'
  const pop = Object.freeze({sharp: 32, depth: 38})
  const Y = (r, g, b) => 0.2126*r + 0.7152*g + 0.0722*b
  const unit = n => Math.max(0, Math.min(1, n))

  // Each bucket accumulates channel offsets from gray, relative to luminance.
  // Nearly neutral pixels get the strongest vote. Saturated objects, clipped
  // channels and black pixels are unreliable clues about the illuminant.
  function analyze(src) {
    const hist = new Uint32Array(256)
    const sums = Array.from({length: 4}, () => [0, 0, 0, 0])
    let count = 0
    function add(bucket, r, g, b, y, weight) {
      const scale = weight / y
      bucket[0] += (r-y)*scale
      bucket[1] += (g-y)*scale
      bucket[2] += (b-y)*scale
      bucket[3] += weight
    }
    for (let i = 0; i < src.length; i += 4) {
      if (src[i+3] < 100) continue
      const r = src[i], g = src[i+1], b = src[i+2], y = Y(r,g,b)
      hist[Math.round(y)]++
      count++
      const hi = Math.max(r,g,b)
      if (y < 12 || hi > 251) continue
      const spread = (hi-Math.min(r,g,b))/(y+12)
      const distance = spread*spread*19
      const vote = unit((y-12)/40)/(1+distance*distance)
      const dark = unit((127-y)/80), bright = unit((y-127)/82)
      add(sums[0], r,g,b,y, vote)
      add(sums[1], r,g,b,y, vote*dark)
      add(sums[2], r,g,b,y, vote*(1-dark-bright))
      add(sums[3], r,g,b,y, vote*bright)
    }
    const estimate = ([r,g,b,weight], prior, mass) =>
      [r,g,b].map((sum, k) => (sum + prior[k]*mass)/(weight+mass))
    const cast = estimate(sums[0], [0,0,0], Math.max(1,count)*0.045)
    const regions = sums.slice(1).map(s => estimate(s, cast, Math.max(1,count)*0.023))
    function percentile(fraction) {
      let left = Math.max(1, Math.ceil(count*fraction))
      for (let y=0; y<256; y++) if ((left -= hist[y]) <= 0) return y
      return 0
    }
    const floor = percentile(0.005)
    const strength = unit((percentile(0.12)-floor)/35)*unit((95-floor)/45)
    const toe = Math.min(52, floor)*unit((96-floor)/40)*unit((percentile(0.92)-floor)/70)
    return {hist, cast, regions, floor, toe, adaptive:{strength}}
  }

  // Interpolate white balance by tone for Natural. A user-selected gray overrides
  // both estimates. Cache the factors and tone curve in a small lookup table.
  function correct(src, analysis, options, regional) {
    const {cast = 100, blacks = 100, light = 0, anchor, sample, firstPass} = options
    if (cast === 0 && blacks === 0 && light === 0) return src
    const [low, mid, high] = analysis.regions
    const gray = sample && Y(...sample)
    const extra = firstPass ? 0 : analysis.adaptive.strength
    const point = Math.min(254,(anchor ?? analysis.toe*(0.44 + extra*(regional ? 0.26 : 0.46)))*blacks/100)
    const table = new Float32Array(4*256)
    for (let y=0; y<256; y++) {
      const dark = unit((127-y)/80), bright = unit((y-127)/82)
      for (let k=0; k<3; k++) {
        const estimate = regional
          ? low[k]*dark + mid[k]*(1-dark-bright) + high[k]*bright
          : analysis.cast[k]
        const gain = gray ? gray/Math.max(1,sample[k]) : 1/(1+Math.min(0.28,Math.max(-0.22,estimate))*0.92)
        table[y*4+k] = (gain-1)*cast/100
      }
      const t = unit((y-point)/(255-point))
      table[y*4+3] = (t*255 + light*4*t*(1-t)) / Math.max(1,y)
    }
    const out = new Uint8ClampedArray(src.length)
    for (let i=0; i<src.length; i+=4) {
      const r=src[i], g=src[i+1], b=src[i+2], a=src[i+3]
      const luma = Y(r,g,b)
      const offset = Math.round(luma)*4
      const weight = gray ? 1 : 1-0.72*unit((Math.max(r,g,b)-Math.min(r,g,b)-32)/120)
      const red=r*(1+table[offset]*weight)
      const green=g*(1+table[offset+1]*weight)
      const blue=b*(1+table[offset+2]*weight)
      // Match the tone target after white balance, including manual black sampling.
      const scale = table[offset+3]*luma/Math.max(0.001,Y(red,green,blue))
      out[i] = a ? red*scale : r
      out[i+1] = a ? green*scale : g
      out[i+2] = a ? blue*scale : b
      out[i+3] = a
    }
    return out
  }

  // Recover only lost warm chroma. Preserve the user's exposure and apply
  // saturation last so -100 always gives neutral gray.
  function warmth(src, base, i) {
    const light = unit((Y(src[i],src[i+1],src[i+2])-100)/95)
    const original = src[i]-src[i+2]
    const loss = original - (base[i]-base[i+2])
    return light*unit(original/26)*unit(loss/10)
  }
  function detectWarmth(src, base, width, height, seg) {
    let detected=0, count=0
    for (let i=0; i<src.length; i+=4) {
      if (src[i+3] < 100) continue
      count++
      let recovery = warmth(src,base,i)
      if (seg && recovery > 0) {
        // A red color cast over skin is not a light source. Protect genuine
        // highlights in snow and bright sky and favor visible lamps.
        const x = (i/4) % width, y = Math.floor(i/4/width)
        const j = Math.floor(y*seg.height/height)*seg.width + Math.floor(x*seg.width/width)
        const id = seg.id[j], confidence = seg.confidence[j]
        if (id === 1) recovery *= 1-0.85*confidence
        else if (id === 159 || id === 187 || id === 10 || id === 130) recovery *= 1+confidence
      }
      detected += recovery
    }
    return {amount: Math.round(80*unit((detected/Math.max(1,count)-0.002)*6))}
  }
  function level(profile, o) {
    if (o.warm != null) return o.warm
    if (o.sample || o.cast === 0 || (o.scene && !o.preserveLighting)) return 0
    return profile.amount
  }
  function finish(src, base, profile, o) {
    const amount = level(profile,o)/100
    const saturation = 1+(o.saturation ?? 0)/100
    if (!amount && saturation === 1) return base
    const out = new Uint8ClampedArray(base)
    for (let i=0; i<base.length; i+=4) {
      if (!base[i+3]) continue
      const y = Y(base[i],base[i+1],base[i+2])
      const balance = amount ? amount*warmth(src,base,i) : 0
      const delta = balance ? Y(src[i],src[i+1],src[i+2])-y : 0
      for (let k=i; k<i+3; k++) {
        const value = base[k]+(src[k]-base[k]-delta)*balance
        out[k] = y+(value-y)*saturation
      }
    }
    return out
  }

  // A rolling sum limits scratch space to two rows even for a 25 MP image.
  // Weight the blur by coverage so hidden RGB cannot darken cutout edges.
  function residual(src,w,h,radius) {
    const row = new Float64Array(w), coverage = new Float64Array(w)
    const result = new Int8Array(w*h)
    function accumulate(y, direction) {
      for (let x=0,i=4*w*y; x<w; x++,i+=4) {
        const weight=direction*src[i+3]
        row[x]+=weight*Y(src[i],src[i+1],src[i+2])
        coverage[x]+=weight
      }
    }
    for (let y=0; y<Math.min(radius,h); y++) accumulate(y,1)
    for (let y=0; y<h; y++) {
      if (y+radius<h) accumulate(y+radius,1)
      if (y>radius) accumulate(y-radius-1,-1)
      let sum=0, alpha=0
      for (let x=0; x<Math.min(radius,w); x++) {sum+=row[x]; alpha+=coverage[x]}
      for (let x=0, j=y*w; x<w; x++, j++) {
        if (x+radius<w) {sum+=row[x+radius]; alpha+=coverage[x+radius]}
        if (x>radius) {sum-=row[x-radius-1]; alpha-=coverage[x-radius-1]}
        const i=4*j
        if (!src[i+3]) continue
        const difference=Y(src[i],src[i+1],src[i+2])-sum/alpha
        // Quarter-tone units shared with the scene pass. Bound high-contrast edges.
        result[j]=Math.max(-127,Math.min(127,Math.round(difference*4)))
      }
    }
    return result
  }
  function prepare(src,w,h) {
    const radius = Math.min(18,Math.max(4,Math.round(Math.min(w,h)/110)))
    return {fine:residual(src,w,h,1), wide:residual(src,w,h,radius)}
  }
  function sharpen(src,{fine,wide},{sharp=0,depth=0}) {
    if (!sharp && !depth) return src
    const out = new Uint8ClampedArray(src)
    for (let i=0,j=0; i<src.length; i+=4,j++) {
      if (!src[i+3]) continue
      const edge = fine[j]*0.25
      const contrast = (wide[j]-fine[j])*0.25
      // Soft limits suppress noise and keep strong outlines from ringing.
      const gain = edge*unit(Math.abs(edge)/2)*sharp*0.017/(1+Math.abs(edge)/13)
        + contrast*depth*0.009/(1+Math.abs(contrast)/16)
      const light = Y(src[i],src[i+1],src[i+2])
      const change = gain*unit((gain>0 ? 255-light : light)/24)
      out[i]+=change
      out[i+1]+=change
      out[i+2]+=change
    }
    return out
  }

  Object.assign(globalThis, {
    ColorCheck:{Y,analyze,apply:(src,analysis,o={}) => correct(src,analysis,o,false)},
    NaturalColor:{apply:(src,w,h,analysis,o={}) => correct(src,analysis,o,true)},
    Lighting:{analyze:detectWarmth,level,apply:finish},
    Detail:{pop,prepare,apply:sharpen}
  })
})()
