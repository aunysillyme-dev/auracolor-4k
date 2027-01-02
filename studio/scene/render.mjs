// Optional second pass over Natural. No demo names, coordinates, or fixed colors.
// All maps use normalized image coordinates. Dynamic per-pixel gains stay in sRGB.
const clip=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const ramp=(x,a,b)=>{const t=clip((x-a)/(b-a));return t*t*(3-2*t)}
const luma=(r,g,b)=>.2126*r+.7152*g+.0722*b
const group=new Uint8Array(256)
const HUMAN=1,PET=2,PAINT=3,LIGHT=4,SKY=5,SNOW=6,GROUND=7,WALL=8,PLANT=9,ITEM=10,WATER=11,DISTANT=12
for(const [kind,ids] of [
  [HUMAN,[1]],[PET,[17,18,19,20,21,22,23,24]],[PAINT,[2,3,4,5,6,7,8,9]],
  [LIGHT,[10,130]],[SKY,[187]],[SNOW,[159]],[GROUND,[118,125,149,161,190,191]],
  [WALL,[128,151,171,175,176,177,185,197,198,199]],[PLANT,[64,184,193]],
  [ITEM,[47,51,168,195]],[WATER,[148,155,178]],[DISTANT,[192]]
])for(const id of ids)group[id]=kind

function sample(values,w,h,x,y){
  const a=clip(x*w-.5,0,w-1),b=clip(y*h-.5,0,h-1)
  const u=a|0,v=b|0,i=v*w+u,x1=u===w-1?0:1,y1=v===h-1?0:w
  const fx=a-u,fy=b-v
  return (values[i]*(1-fx)+values[i+x1]*fx)*(1-fy)+(values[i+y1]*(1-fx)+values[i+x1+y1]*fx)*fy
}

// Estimate the tint left on plausible neutral materials. Give each category a
// vote regardless of its area. A single colorful object cannot set white balance.
// The light field tracks bright chromatic emitters and their possible spill.
function survey(src,base,w,h,seg){
  const size=24, n=size*size
  const lights=new Float32Array(n*3)
  const votes=new Map()
  let pets=0,dark=0,ice=0,area=0,skyR=0,skyB=0,skyMass=0
  const step=Math.max(1,Math.floor(Math.max(w,h)/440))
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
    const i=(y*w+x)*4
    if(src[i+3]<200)continue
    const u=(x+.5)/w,v=(y+.5)/h,j=Math.floor(v*seg.height)*seg.width+Math.floor(u*seg.width)
    const id=seg.id[j],kind=group[id],trust=seg.confidence[j]
    const r=src[i],g=src[i+1],b=src[i+2],l=luma(r,g,b)
    const hi=Math.max(r,g,b),span=hi-Math.min(r,g,b)
    area++
    if(kind===SKY){skyR+=(r-g)*trust;skyB+=(b-g)*trust;skyMass+=trust}
    if(kind===SNOW)ice+=trust
    if(kind===PET){pets+=trust;if(l<42)dark+=trust}
    // Require a bright channel plus lightness or a confident lamp mask.
    const emitter=Math.max((kind===LIGHT?trust:0)*ramp(hi,135,212),
      ramp(hi,236,254)*ramp(l,67,162)*ramp(span,76,141)*(kind===SKY||kind===SNOW ? .08 : 1))
    if(emitter>.03&&span>20){
      const pos=3*(Math.floor(v*size)*size+Math.floor(u*size))
      const gain=emitter*ramp(span,20,110)
      lights[pos]+=gain*(r-g)/span
      lights[pos+1]+=gain*(b-g)/span
      lights[pos+2]+=gain
    }
    if(trust<.4||l<17||l>246||span/(l+16)>.55||[SKY,LIGHT,WATER,PLANT].includes(kind))continue
    if(![WALL,ITEM,GROUND,HUMAN,SNOW,DISTANT,PAINT,PET].includes(kind))continue
    const low=kind===HUMAN?.18:.4
    const wt=trust*(1-ramp(span/(l+16),low,low+.16))
    if(wt<=0)continue
    const t=votes.get(id)||{n:0,a:0,b:0}
    t.n+=wt;t.a+=wt*(base[i]-base[i+1])/(l+24);t.b+=wt*(base[i+2]-base[i+1])/(l+24)
    votes.set(id,t)
  }
  let a=0,b=0,mag=0,mass=0
  for(const vote of votes.values()){
    const wt=ramp(vote.n,10,130)
    const ra=vote.a/vote.n,ba=vote.b/vote.n
    a+=wt*ra;b+=wt*ba;mag+=wt*Math.hypot(ra,ba);mass+=wt
  }
  const strength=ramp(mass,1.25,3)*ramp(Math.hypot(a,b)/Math.max(.001,mag),.35,.87)
  a=clip(a/Math.max(1,mass),-.2,.2)*strength
  b=clip(b/Math.max(1,mass),-.2,.2)*strength
  // Spread locally. Favor vertical correspondence for reflections on a wet surface.
  const red=new Float32Array(n),blue=new Float32Array(n),power=new Float32Array(n)
  for(let j=0;j<n;j++){
    const gain=lights[j*3+2]
    if(gain<=0)continue
    const mx=lights[j*3]/gain,my=lights[j*3+1]/gain
    const intensity=ramp(gain,0,Math.max(3,w*h/(step*step*n)*.064))
    for(let k=0;k<n;k++){
      const dx=(k%size-j%size),dy=Math.floor(k/size)-Math.floor(j/size)
      const weight=intensity*(Math.exp(-.12*(dx*dx+dy*dy))+(dy>0?.36*Math.exp(-.18*dx*dx-.004*dy*dy):0))
      red[k]+=weight*mx;blue[k]+=weight*my;power[k]+=weight
    }
  }

  const winter=ramp(ice/Math.max(1,area),.016,.11)
  const skyTint=skyB/Math.max(1,skyMass)
  const dusk=ramp(skyMass/Math.max(1,area),.003,.025)*ramp(Math.min(skyR/Math.max(1,skyMass),skyTint),15,54)
  return {a,b,size,red,blue,power,winter,dusk,darkCoat:ramp(dark/Math.max(1,pets),.55,.85)}
}

// Feather neighboring masks together on the model grid so an uncertain edge
// cannot stamp a hard class boundary into the full-resolution color correction.
const channels=13
function masks(seg) {
  const {width:w,height:h}=seg
  const result=new Float32Array(w*h*channels),weights=[1,6,15,20,15,6,1]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const out=(y*w+x)*channels
    for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++){
      const p=clip(y+v,0,h-1)*w+clip(x+u,0,w-1),kind=group[seg.id[p]]
      if(kind)result[out+kind]+=seg.confidence[p]*weights[u+3]*weights[v+3]/4096
    }
  }
  return result
}
function mixClasses(out,grid,w,h,x,y){
  const a=clip(x*w-.5,0,w-1),b=clip(y*h-.5,0,h-1)
  const u=a|0,v=b|0,i=(v*w+u)*channels,dx=u===w-1?0:channels,dy=v===h-1?0:w*channels
  const fx=a-u,fy=b-v
  for(let c=1;c<channels;c++){
    const j=i+c
    out[c]=(grid[j]*(1-fx)+grid[j+dx]*fx)*(1-fy)+(grid[j+dy]*(1-fx)+grid[j+dy+dx]*fx)*fy
  }
}

export function render({pixels:src,width:w,height:h,base,texture,maps},preserveLighting=true,options={}){
  if(base.length!==4*w*h||src.length!==base.length)throw Error('Scene dimensions do not match')
  const next=new Uint8ClampedArray(base)
  if(!maps?.seg||!maps?.depth)return next
  // The two manual droppers take priority over the corresponding scene adjustment.
  const colorStrength=options.sample?0:(options.cast??100)/100
  const toneStrength=options.anchor!=null?0:(options.blacks??100)/100
  if(!colorStrength&&!toneStrength)return next
  const {seg,depth}=maps
  const q=survey(src,base,w,h,seg), grid=masks(seg), mask=new Float32Array(channels)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const j=4*i
    if(!src[j+3])continue
    const u=(x+.5)/w,v=(y+.5)/h
    mixClasses(mask,grid,seg.width,seg.height,u,v)
    const near=sample(depth.values,depth.width,depth.height,u,v)
    const r=base[j],g=base[j+1],b=base[j+2],l=luma(r,g,b)
    const R=src[j],G=src[j+1],B=src[j+2],Y=luma(R,G,B)
    const span=Math.max(r,g,b)-Math.min(r,g,b),sat=span/(l+19)
    const skin=mask[HUMAN]*ramp(R-B,7,37)*ramp(R-G,1,20)
    const animal=q.darkCoat*mask[PET]
    const shadow=animal*(1-ramp(l,37,94))
    const sky=mask[SKY]
    const snow=mask[SNOW]
    const leaf=mask[PLANT]*ramp(g-b,-3,28)*ramp(g-r,-30,8)
    const ground=mask[GROUND]
    const paint=mask[PAINT]
    const light=mask[LIGHT]
    const energy=sample(q.power,q.size,q.size,u,v)
    const ar=sample(q.red,q.size,q.size,u,v),ab=sample(q.blue,q.size,q.size,u,v)
    const match=(ar*(R-G)+ab*(B-G))/(.001+Math.hypot(ar,ab)*Math.hypot(R-G,B-G))
    const reflected=ramp(match,.64,.98)*ramp(energy,.02,.76)*ramp(Math.max(R,G,B)-Math.min(R,G,B),12,78)
    const wet=animal*ramp(B-R,18,55)*ramp(l,35,91)
    const blueGlint=ground*ramp(B-R,27,58)*ramp(l,35,86)*(1-ramp(R-G,-25,0))
    const skyReflection=ground*q.dusk*ramp(Math.min(R-G,B-G),8,45)*ramp(l,39,166)
    const glow=Math.max(light*ramp(Y,14,78),reflected*(1-.9*q.winter),sky*.77,wet*.52,
      mask[WATER]*.66,blueGlint*.7,skyReflection*.4)
    const protect=preserveLighting?glow:0

    // Correct weak, shared residuals only on pixels pointing in the same
    // chromatic direction. Keep true neutrals and isolated paint pigments intact.
    let red=r-g,blue=b-g
    const alignment=(red*q.a+blue*q.b)/(.00001+Math.hypot(red,blue)*Math.hypot(q.a,q.b))
    const neutral=(1-ramp(sat,.27,.75))*(1-skin)*(1-protect)*(1-.8*q.winter)*(1-.65*animal)
    const evidence=ramp(alignment,.24,.94)*neutral*(1-.65*paint)
    const amount=evidence*Math.min((l+18)*1.3,.81*Math.hypot(red,blue)/(.001+Math.hypot(q.a,q.b)))
    red-=q.a*amount;blue-=q.b*amount
    // Temper color on dark fur, leaving bright eyes, wet highlights and naturally
    // warm coats alone. Reduce shared purple in stone more than in colored paint.
    const cool=ramp(b-r,0,9)
    const violet=ramp(Math.min(r-g,b-g),1,31)
    const masonry=ground+mask[WALL]*.68
    const white=mask[ITEM]*ramp(l,96,167)+mask[HUMAN]*ramp(l,133,200)*(1-skin)
    const frost=q.winter*cool*ramp(l,108,217)*(1-ramp(sat,.48,.84))*(1-sky)
    const haze=clip(.58*shadow*cool+.52*violet*masonry*(1-ramp(sat,.71,1.35))+
      (.32+.48*snow)*frost+.69*white*(1-ramp(sat,.12,.38)))
    const chroma=1-haze*(1-protect)
    red*=chroma;blue*=chroma
    // Boost weak subject colors only where evidence favors a pigment.
    const pigment=paint*ramp(g-r,3,28)*(1-ramp(sat,.54,1.18))+.65*leaf
    const gain=1+(.18*pigment+.12*animal*ramp(r-b,9,32))*(1-protect)
    red*=gain;blue*=gain
    const keep=protect*ramp(Math.max(R,G,B),0,5)*(.56+.32*light)
    red+=(R-G-red)*keep;blue+=(B-G-blue)*keep
    if(colorStrength!==1){
      red=(r-g)+colorStrength*(red-(r-g))
      blue=(b-g)+colorStrength*(blue-(b-g))
    }
    // Adaptive separation in real predicted layers, with restrained texture on faces.
    const front=ramp(near,.22,.88)
    const separation=texture.wide[i]/4*(front*.53-.17)+texture.fine[i]/4*(front*.14-.08)
    const tone=(l-110)*Math.sin(Math.PI*l/255)
    const volume=front*.086*tone+(front-.32)*5+paint*4+leaf*4+skin*2
    const detail=(separation+volume)*(1-.72*skin)*(1-.88*sky)
    const lift=shadow*(8*ramp(l,7,39)-3.8*(1-ramp(l,8,19)))
    const mid=ramp(l,2,18)*(1-ramp(l,214,250))
    let level=l+mid*detail*(1-.68*protect)+lift*ramp(l,1,7)
    level+=(Y-level)*protect*(.48+.29*light)*(1-.8*animal)
    if(toneStrength!==1)level=l+toneStrength*(level-l)
    level=clip(level,0,255)
    // Reconstruct at the target luminance and shrink chroma to fit in gamut.
    const dg=-.2126*red-.0722*blue,dr=dg+red,db=dg+blue
    const fit=Math.min(1,level/Math.max(.0001,-dr,-dg,-db),(255-level)/Math.max(.0001,dr,dg,db))
    const opacity=src[j+3]/255
    next[j]=r+opacity*(level+fit*dr-r)
    next[j+1]=g+opacity*(level+fit*dg-g)
    next[j+2]=b+opacity*(level+fit*db-b)
  }
  return next
}
