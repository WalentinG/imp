'use strict';
// Design catalogue. A theme changes the skin of an existing object, never its position.
// Province overrides let multiple continents share a single grid.
const LAND_THEMES={
 north:{peakWidth:.81,mountain:'granite',peaks:[1,2,3,4,5,6],autumn:true,forest:'woods',forests:{huron:'taiga',sioux:'taiga'}},
 central:{peakWidth:.73,mountain:'red',peaks:[1,2,3,4,6],volcano:5,forests:{pueblo:'thorn'},forest:'jungle',understory:'palm',scrub:'thorn'},
 south:{foothills:true,profiles:['cordillera-1','cordillera-2','cordillera-3','cordillera-4','sierra-1','sierra-2','sierra-3','sierra-4','andes-4'],fields:{i:'orchard',u:'reed'},cotton:'cotton-andes',peakWidth:.79,mountain:'andes',peaks:[1,2,3,4,5],forest:'yunga',understory:'palm'}
}
const TRIBE_ART={
 huron:['bark',2],iroquois:['bark',1],cherokee:['bark',2],sioux:['tipi',1],
 pueblo:['pueblo',1],aztec:['temple',1],maya:['temple',2],
 chibcha:['stone',2],inca:['stone',1],tupi:['tupi',1]
}
const LAKE_TOWNS=new Set(['nw-temple-capital-1'])
const CROPS={u:'cane',t:'leaf',c:'boll',i:'berry'}
const GROUND_ART={d:{sets:['dune','dune','mesa'],tint:'#d9a466'},n:{sets:['tundra'],tint:'#b2b3a1'}}

function createLandscape(grid,sprites,S){
 const art=grid.art||{}, {rand,noise}=randomField(grid.seed)
 const province=(x,y)=>provinceNumber(grid.provinces?.[y]?.[x])
 const counts={orchard:4,reed:4,yunga:4,cordillera:4,'cotton-andes':4,autumn:4,jungle:6,cane:5}
 const pick=(set,n)=>set&&sprites['nw-'+set+'-'+(1+n%(counts[set]||2))]
 // Use different profiles on neighbouring peaks, including staggered diagonals.
 const summits=new Map()
 function peak(theme,x,y){
  const index=y*grid.w+x
  const score=rand(x,y,807)
  let best=-Infinity,choice
  for(const [n,variant] of (theme.profiles||theme.peaks).entries()){
   let value=rand(x,y,910+(theme.profiles?n:variant))
   if(theme.profiles){
    // Broad mossy faces at valley shoulders. Reserve angular summits for the spine.
    const shoulder=neighbors(x,y).some(([a,b])=>['c','.','i'].includes(grid.cells[b]?.[a]))
    if(shoulder&&['sierra-3','sierra-4'].includes(variant))value+=.21
    if(variant.startsWith('cordillera'))value-=.08
    if(variant==='andes-4')value-=.25
   }
   for(let j=y-2;j<=y;j++)for(let i=x-2;i<=x+2;i++){
    if(i<0||i>=grid.w)continue
    const other=summits.get(j*grid.w+i)
    if(theme.profiles&&String(other).startsWith('cordillera')&&variant.startsWith('cordillera'))value-=.13
    if(other!==variant)continue
    const d=Math.hypot(x+shift(y)-i-shift(j),j-y)
    value-=d<1.2?5:d<2.2?1.1:.2
   }
   if(value>best){best=value;choice=variant}
  }
  if(theme.volcano){
   let high=true
   for(let j=y-4;j<=y+4;j++)for(let i=x-4;i<=x+4;i++)
    if(grid.cells[j]?.[i]==='M'&&rand(i,j,807)>score)high=false
   if(high)choice=theme.volcano
  }
  summits.set(index,choice)
  if(theme.profiles)return sprites['nw-'+choice]
  return sprites['nw-'+theme.mountain+'-'+choice]
 }
 const crowns=new Map(),stands=new Map()
 // Keep shadowed leaves green. Only light-catching clusters turn copper.
 function bloom(base){
  const name=base.name+'-bloom'
  if(crowns.has(name))return crowns.get(name)
  const image=document.createElement('canvas')
  image.width=base.image.width;image.height=base.image.height
  const ctx=image.getContext('2d')
  ctx.drawImage(base.image,0,0)
  const frame=ctx.getImageData(0,0,image.width,image.height),p=frame.data
  for(let i=0;i<p.length;i+=4){
   if(!p[i+3])continue
   const flowers=smooth(clamp(.32+1.9*leafField.noise((i/4)%image.width,Math.floor(i/(4*image.width)),22,812)))
   const t=i/4<image.width*image.height*.61?flowers*clamp((p[i+1]-p[i]+9)/21)*smooth(clamp((p[i+1]-78)/94))*clamp((p[i]-p[i+2])/64):0
   p[i]+=136*t;p[i+1]-=(base.name.charCodeAt(base.name.length-1)%2?76:44)*t;p[i+2]+=9*t
  }
  ctx.putImageData(frame,0,0)
  const result={...base,name,image}
  crowns.set(name,result)
  return result
 }
 // Tapered wood, with reflected light on the shaded side. All offsets are
 // local to the sprite. Keep the foot fixed when a leader leans out.
 function limb(c,x,y,a,b,u,v,width){
  for(const [offset,f,color] of [[0,1,'#30231c'],[-.12,.62,'#815638'],[-.29,.23,'#dbac68']]){
   const w=f*width,d=offset*width
   c.fillStyle=color;c.beginPath()
   c.moveTo(x+d-w*.5,y)
   c.quadraticCurveTo(a+d-w*.44,b,u+d*.35-w*.16,v)
   c.lineTo(u+d*.35+w*.16,v)
   c.quadraticCurveTo(a+d+w*.44,b,x+d+w*.5,y)
   c.fill()
  }
 }
 // A crown of overlapping feather leaves. Project each rachis in 3D,
 // then drape split leaflets along it. Distant leaves go behind the stem.
 function frond(c,index,x,y,h){
  if(index%4===3){
   const w=h*208/232
   c.drawImage(sprites['flora-fronds'].image,index%4*208,Math.floor(index/4)*232,208,232,x-w/2,y-h*184/232,w,h)
   return
  }
  c.save();c.translate(x,y);c.scale(h/232,h/232)
  const r=(i,k)=>leafField.rand(i,k,708+index)
  const lean=(r(1,1)-.5)*39,top=-107-11*r(1,2),bow=lean*.42+(r(2,1)-.5)*46
  const count=16+index%5,leaves=[]
  for(let i=0;i<count;i++){
   const angle=i*2.4+r(i,3)*.55+index
   const depth=Math.sin(angle),length=(60+19*r(i,4))*(1-.36*i/count)
   leaves.push({i,dx:length*Math.cos(angle),depth})
  }
  limb(c,0,8,bow,-47,lean,top,7+4*r(4,1))
  for(let j=2;j<24;j++){
   const t=j/24,u=2*bow*t*(1-t)+lean*t*t,v=8*(1-t)**2-94*t*(1-t)+top*t*t
   c.fillStyle='#35251aa0';c.fillRect(u-2.7,v,5.1-2*t,1.3)
  }
  c.translate(lean,top)
  const colors=['#162715','#283811','#47521b','#637223','#929022','#bec13a','#eacc58']
  for(const {i,dx,depth} of leaves.sort((a,b)=>a.depth-b.depth)){
   const age=1-i/count,dy=depth*32+age*38-25+19*r(i,6)
   const rise=14+15*r(i,5)-age*8,twist=depth*14
   const light=1.17+1.63*r(i,7)-.85*dx/70+.58*(1-age)
   const spine=t=>[dx*t+twist*4*t*(1-t),dy*t-rise*4*t*(1-t)]
   const tone=f=>colors[Math.round(clamp(f,0,6))]
   // Uneven, torn margins around a dark folded midrib.
   c.strokeStyle=tone(light-.7);c.lineWidth=2.1
   c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(dx*.5+twist*2,dy*.5-2*rise,dx,dy);c.stroke()
   for(const sign of [-1,1])for(let j=1;j<20;j++){
    const t=j/20,[a,b]=spine(t),[e,f]=spine(t+.078)
    if(j>8&&r(i,132+sign*j)<.075)continue
    const span=(.78+.65*r(i,40+sign*j))*Math.sin(t*3.14)**.62
    const u=a+span*(dx*.155-sign*depth*16),v=b+span*(14+age*7+sign*dx*.12+dy*.11)
    c.fillStyle=tone(light+(sign===1?1.55:-1.18)+1.75*(r(i,80+sign*j)-.5)+.75*t)
    c.beginPath();c.moveTo(a,b);c.quadraticCurveTo((a+u)*.5,(b+v)*.5-4,u,v)
    c.quadraticCurveTo((e+u)*.5,(f+v)*.5-1,e,f);c.fill()
    if(sign===1&&j%3===0){
     c.strokeStyle=tone(light+2.45);c.lineWidth=.72
     c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.stroke()
    }
   }
  }
  c.restore()
 }
 // Separate the branching structure from the shadow on the forest floor.
 // Shorter lateral boughs carry independent masses of foliage.
 function emergent(c,index,r){
  const lean=39*(r(13)-.5),x=104+lean,y=65+24*r(14)
  const fork=130+13*r(15)
  limb(c,104,202,105-lean*.32,fork,x,y,11+5*r(21))
  const boughs=[]
  for(let i=0;i<5;i++){
   const side=i%2?-1:1,u=x+side*(25+29*r(30+i)),v=y+31-11*i+18*r(40+i)
   const t=.35+i*.09
   const a=104+lean*(t*t-.64*t*(1-t)),b=202*(1-t)**2+2*fork*t*(1-t)+y*t*t
   limb(c,a,b,a+side*29,v+35,u,v,6-i*.58)
   boughs.push([u,v,65+35*r(50+i)])
  }
  // A lower lateral crown partially obscures the forks on older trees.
  if(index%4!==0)boughs.push([x+37*(r(66)-.5),y+43,73+30*r(67)])
  boughs.push([x,y-23,99+25*r(60)])
  for(const [i,[u,v,w]] of boughs.entries()){
   const h=w*(.64+.25*r(70+i))
   c.drawImage(foliage((index+i*7)%36).image,u-w*.5,v-h*.64,w,h)
  }
 }
 function upper(index,palm){
  const name=(palm?'palm-':'upper-')+index
  if(crowns.has(name))return crowns.get(name)
  const base=foliage(index),image=document.createElement('canvas')
  image.width=208;image.height=232
  const c=image.getContext('2d'),r=k=>leafField.rand(index,k,437)
  c.imageSmoothingQuality='high'
  const floor=58+58*r(17)
  c.drawImage(base.image,10,225-floor,188,floor)
  const shadow=c.createRadialGradient(98,156,6,109,153,69)
  shadow.addColorStop(0,'#041a16b0');shadow.addColorStop(1,'#08150700')
  c.fillStyle=shadow;c.fillRect(0,39,208,185)
  if(palm){
   // A younger palm leans out from under some of the large crowns.
   if(index%3===0)frond(c,(index+7)%16,44+117*r(8),177,87+48*r(9))
   frond(c,index,104,184,232)
  }else if(index%3!==1)emergent(c,index,r)
  else{
   // Stand-alone upper storey, registered over the shaded woodland floor.
   c.drawImage(sprites['flora-trees'].image,index%6*208,Math.floor(index/6)*232,208,232,0,0,208,232)
  }
  const low=foliage((index+14)%36)
  c.drawImage(low.image,16+77*r(7),167+9*r(19),92,44)
  if(index%3!==1)c.drawImage(sprites['flora-scrub'].image,42+61*r(18),162,66,45)
  const result={...base,name,image,anchor:[.5,.88]}
  crowns.set(name,result)
  return result
 }
 // A single woodland palette shared by the canopy, the low branches at the
 // edge of a field and the ground layer. Build only the shapes in use.
 const leafField=randomField(239714)
 function foliage(index){
  const name='canopy-'+index
  if(crowns.has(name))return crowns.get(name)
  const base=pick('yunga',index)
  const image=document.createElement('canvas')
  const side=image.width=image.height=176
  const c=image.getContext('2d'),r=(i,k)=>leafField.rand(i,k,index)
  c.imageSmoothingQuality='high'
  // Low branches and dark leaves fill the hollow between neighbouring trees.
  // Each tree has a different set of leaders and a windward shoulder.
  const wind=(r(71,4)-.5)*.29,branches=[]
  for(let i=0;i<16;i++){
   const a=i*2.4+r(i,1)*.62,b=Math.sqrt(i/16)
   const x=.5+Math.cos(a)*.33*b+wind*(1-b)*.55
   const y=.48+Math.sin(a)*.34*b
   const width=(.36+.44*r(i,2))*(1-.53*b)
   branches.push({i,x,y,width,b})
  }
  for(const {i,x,y,width,b} of branches.sort((a,b)=>b.b-a.b)){
   const source=i<6&&r(i,6)<.65?sprites['nw-jungle-'+(3+Math.floor(r(i,7)*4))].image:pick('yunga',Math.floor(r(i,5)*4)).image
   const w=side*width,h=w*(.7+.39*r(i,3))
   c.save();c.translate(side*x,side*y)
   c.rotate((r(i,4)-.5)*1.18)
   c.transform(1,0,wind,1,0,0)
   c.drawImage(source,-w*.5,-h*.48,w,h)
   c.restore()
  }
  const data=c.getImageData(0,0,side,side),p=data.data
  const warm=index%3-1
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   const i=(x+side*y)*4
   if(!p[i+3])continue
   const u=x/side,v=y/side
   const n=leafField.noise(x,y,23,index)+.45*leafField.noise(x,y,8,index+230)
   const edge=Math.min(u,v,1-u,1-v)
   const f=smooth(clamp(edge*8))
   const depth=smooth(clamp((v+.25*u-.5)*1.8-.21*n))
   const bright=clamp((p[i+1]-62)/114)
   const lit=(.78+.31*bright+.21*n+.09*(1-u))*(1-.52*depth)
   p[i]=p[i]*lit*(1.06+.10*warm)
   p[i+1]=p[i+1]*lit*(.94+.054*warm)
   p[i+2]=p[i+2]*lit+depth*13+6-3*warm
   p[i+3]*=f*smooth(clamp((1-v)*3.4+.21*n))
  }
  c.putImageData(data,0,0)
  const result={...base,name,image,anchor:[.5,.88]}
  crowns.set(name,result)
  return result
 }
 // Scale down the whole plant in a gap. Keep the crown upright and
 // break up its outline with smaller shoots on either side.
 function sapling(index){
  const name='sapling-'+index
  if(crowns.has(name))return crowns.get(name)
  const base=foliage(index),image=document.createElement('canvas')
  image.width=160;image.height=144
  const c=image.getContext('2d'),r=k=>leafField.rand(index,k,259)
  c.imageSmoothingQuality='high'
  const lean=36*(r(1)-.5)
  c.drawImage(base.image,9,53,142,85)
  if(index%3===0)frond(c,index%16,80+lean,118,110)
  else{
   const h=84+42*r(2)
   c.drawImage(sprites['flora-trees'].image,index%6*208,Math.floor(index/6)*232,208,232,80+lean-h*.45,119-h,h*.9,h)
  }
  for(let i=0;i<3;i++){
   const w=38+39*r(3+i)
   const x=39+i*39-w*.5
   c.drawImage(i===1?sprites['flora-scrub'].image:foliage((index+7+i)%36).image,x,127-w*.82,w,w*.82)
  }
  const result={...base,name,image,anchor:[.5,.87]}
  crowns.set(name,result)
  return result
 }
 // Suppress local repeats even when two adjoining provinces share a border.
 function variedCrown(n,u,v,palm,tall){
  const i=Math.floor(u*2),j=Math.floor(v*2),key=i+','+j
  const count=palm?16:36
  const tone=palm?0:Math.round(2*clamp(.5+.84*noise(u,v,1.14,294)+.36*noise(u,v,.47,295)))
  let choice,score=Infinity
  for(let q=0;q<count;q++){
   const k=palm?(n+q*5)%count:((n+q*5)%12)*3+(tone+Math.floor(q/12))%3
   let cost=0
   for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){
    const near=stands.get(a+','+b)
    if(!near)continue
    for(const t of near)if(t.palm===palm&&t.k===k){
     cost+=Math.max(0,1-(u-t.u)**2-(v-t.v)**2)
    }
   }
   if(cost<score){choice=k;score=cost}
   if(!cost)break
  }
  if(!stands.has(key))stands.set(key,[])
  stands.get(key).push({k:choice,u,v,palm})
  return tall?upper(choice,palm):sapling(choice)
 }
 // Curve clearings across cell edges. The same field controls both
 // understory density and the light reaching the floor under lower trees.
 function opening(u,v){
  const bend=noise(u,v,.68,864)*.23
  const gap=noise(u+bend,v-bend,.97,865)+.42*noise(u,v,.39,866)
  return smooth(clamp((gap-.12)*2.15))
 }
 // Sample the same continuous field across staggered cell boundaries.
 // Keep the original anchors and let placement own river and crop clearance.
 function tropical(o,theme,n,original){
  const [x,y]=o.cell,L=grid.cellSize??128,u=o.x/L,v=o.y/L
  const andes=theme===LAND_THEMES.south
  let forest=0,coast=0,rock=0,total=0
  for(const [i,j] of [[x,y],...neighbors(x,y)]){
   const c=grid.cells[j]?.[i]
   if(!c)continue
   const d=Math.hypot(i+shift(j)+.5-u,j+.5-v)
   const t=smooth(clamp(1-d/1.32))
   total+=t
   if(c==='F')forest+=t
   if(c==='~')coast+=t
   if(c==='M'||c==='b')rock+=t
  }
  total=total||1
  const cover=forest/total,shore=coast/total,slope=rock/total
  const patch=noise(u,v,1.36,734)+.36*noise(u,v,.52,735)
  const grove=smooth(clamp(.38+1.21*patch+shore*1.55-slope*1.8-(andes ? .13 : 0)))
  const roll=rand(Math.round(o.x),Math.round(o.y),741)
  // A continuous canopy shared across cell edges, with low brush in openings.
  const clearing=opening(u,v)
  const tall=rand(Math.round(o.x),Math.round(o.y),743)>.08+.49*clearing+.39*slope+.17*shore
  const palm=tall&&o.scale<.98&&roll<(.058+.42*grove+.32*shore)
  const vigor=clamp(.24+.66*cover+.35*noise(u,v,.84,739)-.55*slope)
  // Use a slowly varying crown height and exposure in world space.
  // The local light is shared across individual tree and province boundaries.
  const ridge=noise(u,v,1.18,294)+.35*noise(u,v,.47,295)
  const width=palm ? 1.01+.19*grove+.15*vigor:.85+.19*vigor+.18*ridge+.16*roll
  let sprite=variedCrown(n,u,v,palm,tall)
  if(!sprite)return {sprite:original}
  if(tall&&!palm&&noise(u,v,.74,868)>.26&&roll>.72)sprite=bloom(sprite)
  // Smaller trees follow the contour of the bank and the rock face.
  const edge=smooth(clamp(1-cover+shore*.6+slope*.45))
  const rim=1-.24*smooth(clamp(shore*2.2))-.19*edge-.13*slope
  const age=rand(Math.round(o.x),Math.round(o.y),846)
  const height=palm ? .87+.19*age:.88+.18*vigor+.16*ridge+.24*age
  return {sprite,h:o.ratio*height*(palm?1.04:1)*(tall?1-.14*clearing:1.03),w:S*rim*(tall?1-.23*clearing:.79-.25*clearing)*Math.min(palm?1.32:1.34,o.scale*width)}
 }
 function nature(o,original){
  const [x,y]=o.cell,id=province(x,y)
  const theme=LAND_THEMES[art.themes?.[id]??art.theme]
  if(!theme)return {sprite:original}
  const tribe=art.tribes?.[id]
  const n=Math.floor(rand(Math.round(o.x),Math.round(o.y),o.variant)*65536)
  let set
  switch(o.kind){
   case 'peak':set=theme.mountain;break
   case 'rock':case 'spur':case 'saddle':case 'ridge':set=theme.mountain+'-hill';break
   case 'tree':
    set=theme.forests?.[tribe]||theme.forest
    if(theme.autumn&&set==='woods'&&noise(x,y,2.3,32)+n%17/17>.41)set='autumn'
    if(set===theme.forest&&theme.understory)return tropical(o,theme,n,original)
    break
   case 'shrub':case 'scrub':set=theme.scrub;break
  }
  const sprite=(o.kind==='peak'&&theme.peaks?peak(theme,x,y):pick(set,n))||original

  if(set==='thorn'&&o.kind==='tree')return {sprite,w:o.scale*S*.77}
  if(o.kind==='peak'&&sprite!==original){
   const width=theme.peakWidth??1
   const height=clamp(.79*sprite.image.width/sprite.image.height,.74,1.17)
   if(theme.foothills){
    const connected=neighbors(x,y).filter(([i,j])=>grid.cells[j]?.[i]==='M').length
    const spread=width*(connected>1?1.22:.98)
    return {sprite,w:o.scale*S*spread,h:o.ratio*height/spread,foothills:true}
   }
   if(theme===LAND_THEMES.central){
    const adjacent=neighbors(x,y).map(([i,j])=>grid.cells[j]?.[i])
    const links=adjacent.filter(k=>k==='M').length
    const wet=adjacent.filter(k=>'Fu.'.includes(k)).length
    const cone=sprite.name==='nw-red-5'
    const spread=width*(cone?1.04:1+.075*Math.min(links,3))
    return {sprite,w:o.scale*S*spread,h:o.ratio*height*(cone?1.14:.97)/spread,
     foothills:wet>0,escarpment:true,moisture:clamp(.16*wet+.18*noise(x,y,1.8,914))}
   }
   return {sprite,w:o.scale*S*width,h:o.ratio*height/width}
  }
  if(theme.foothills&&['ridge','saddle','spur','rock'].includes(o.kind))return {sprite,foothills:true}
  return {sprite}
 }

 function site(o,original){
  if(o.layer!==4)return original
  const tribe=art.tribes?.[province(...o.cell)]
  const style=Object.hasOwn(TRIBE_ART,tribe)&&TRIBE_ART[tribe]
  if(!style)return original
  const [set,n]=style
  return sprites['nw-'+set+'-'+original.name+'-'+n]||original
 }
 // Low crowns straddle the boundary between a forest and a planted cell.
 // Draw on the plot layer below rivers, roads, buildings and tall trees.
 function fringe(objects,project,mesh,x,y,theme){
  const X=x+shift(y)+.5,Y=y+.5
  for(const [i,j] of neighbors(x,y)){
   if(!CROPS[grid.cells[j]?.[i]])continue
   const dx=i+shift(j)+.5-X,dy=j+.5-Y
   const seed=1200+100*(j-y+1)+20*(i-x+1)
   for(let k=0;k<5;k++){
    const r=t=>rand(x,y,seed+3*k+t)
    const along=(k-2)*.145+.1*(r(0)-.5)
    // Follow broad bends in the forest boundary across adjoining plantations.
    const edge=noise(X+dx*.5-dy*along,Y+dy*.5+dx*along,1.14,867)
    const across=.49+.12*r(1)+.22*edge+.06*noise(X+along,Y-along,.43,842)
    const a=X+dx*across-dy*along,b=Y+dy*across+dx*along
    const vigor=clamp(.52+.62*noise(a,b,.4,843)+.35*(r(2)-.5))
    if(vigor<.2)continue
    const variant=Math.floor(rand(x,y,seed+15+k)*4)
    const material=foliage(Math.floor(rand(x,y,seed+15+k)*36))
    if(!material)continue
    const [u,v]=project(a,b),radius=S*(.084+.18*vigor+.07*edge)
    objects.push({id:-2,kind:'fringe',cell:[x,y],u,v,material,stand:'fringe',
     A:radius,D:radius,B:-radius*.69,E:radius*.69,
     light:lightAt(mesh,a,b),variant,layer:.05})
   }
  }
 }
 // Mixed-height woodland floor. Keep the plant silhouettes but dissolve
 // the base of each group in the same leaf litter and contact shadow.
 const thickets=new Map()
 const lakeSeats=grid.towns?.filter(t=>t.type==='capital'&&art.tribes?.[t.province]==='aztec')||[]
 function thicket(seed){
  if(thickets.has(seed))return thickets.get(seed)
  const image=document.createElement('canvas')
  image.width=256;image.height=196
  const c=image.getContext('2d'),r=(i,k)=>rand(i,k,seed+3401)
  c.imageSmoothingQuality="high"
  c.translate(128,98);c.scale(1,.76)
  const shade=c.createRadialGradient(0,8,3,0,8,116)
  shade.addColorStop(0,'#172d1cf5');shade.addColorStop(.57,'#334020b7');shade.addColorStop(1,'#43542300')
  c.fillStyle=shade;c.fillRect(-128,-128,256,256)
  for(let i=0;i<310;i++){
   const a=r(i,1)*6.28,d=112*Math.sqrt(r(i,2))
   c.globalAlpha=clamp((117-d)/45)
   c.fillStyle=['#8c842f','#343908','#c79d4b','#5a5a18'][i%4]
   c.fillRect(d*Math.cos(a),d*Math.sin(a),1+5*r(i,3),1+3*r(i,4))
  }
  for(let i=0;i<24;i++){
   const y=i*7-82,x=(r(i,5)-.5)*184
   const f=clamp(1-Math.hypot(x,y)/112)
   if(f<.08)continue
   const w=(24+64*r(i,7))*(.42+f),h=w*(.62+.34*r(i,8))
   c.globalAlpha=.92*smooth(clamp(f*1.82))
   const s=i%3===0?sprites['flora-scrub']:foliage((i*7+seed*13)%36)
   c.drawImage(s.image,x-w*.5,y-h*.68,w,h)
  }
  c.globalAlpha=1
  if(seed===7||seed===1||seed===10){
   if(seed===7)frond(c,4,-33,44,116)
   frond(c,seed,seed===7?21:0,48,151+31*r(0,23))
   c.drawImage(sprites["flora-scrub"].image,-36,13,76,54)
  }
  const mat={name:'valley-brush-'+grid.seed+'-'+seed,image}
  thickets.set(seed,mat)
  return mat
 }
 function understory(objects,project,K,mesh,x,y,kind){
  const cx=x+shift(y)+.5,cy=y+.5
  for(let i=0;i<12;i++){
   const a=cx+((i%4)+rand(x,y,901+i))/4-.5
   const b=cy+(Math.floor(i/4)+rand(x,y,921+i))/3-.5
   if(world.field(a,b,'scree')>.48)continue
   const cover=noise(a,b,.77,913)+.45*noise(a,b,.31,997)
   const terrace=!!CROPS[kind]
   if(terrace&&Math.hypot(a-cx,b-cy)<.41)continue
   const gap=kind==='F'?opening(a,b):0
   const band=noise(a,b,1.34,734)+.36*noise(a,b,.52,735)
   const threshold=terrace ? .02 : kind==='F' ? -.83+1.44*gap : -.5
   if(cover<threshold)continue
   const shore=world.coast(a,b)
   if(shore<.16)continue
   const size=(terrace ? .22 : kind==='F' ? .46-.15*gap : .43)+.13*cover+.13*rand(x,y,950+i)
   const radius=Math.round(S*Math.min(size,shore*.7)/2)*2
   const [u,v]=project(a,b)
   const hedge=kind==='u'&&Math.abs(noise(a,b,1.14,942))<.155
   // Young palms follow the same wet bands as the tall trees.
   const seed=rand(x,y,970+i)
   const nursery=(kind==='F'||kind==='.')&&(shore<.69||band>.33)&&gap<.68
   const variant=nursery?[1,7,10][Math.floor(seed*3)]:hedge&&i%5===0?7:[0,2,3,4,5,6,8,9,11][Math.floor(seed*9)]
   objects.push({id:-2,kind:'understory',material:thicket(variant),cell:[x,y],u,v,
    A:radius,D:radius,B:-radius*.72*K,E:radius*.72*K,
    light:Math.round(lightAt(mesh,a,b)*10)/10,variant,layer:hedge ? .035 : -.1})
  }
 }

 // Herb layer on the dry shoulder and in gaps between plantations. Each
 // clump is baked once; only its footprint and exposure vary in the field.
 const tussocks=new Map()
 function tussock(index){
  if(tussocks.has(index))return tussocks.get(index)
  const image=document.createElement('canvas')
  image.width=156;image.height=108
  const c=image.getContext('2d'),r=(i,j)=>leafField.rand(i,j,187+index)
  const dry=index<4
  const palette=dry?['#3f361e','#756127','#917b32','#b7a24e','#e8be61']:
   ['#152914','#354215','#59631d','#8e932f','#c8bc57']
  for(let i=0;i<30;i++){
   const a=i*2.4,d=Math.sqrt(r(i,2))
   const x=75+56*d*Math.cos(a),y=43+i*1.4
   const h=(8+23*r(i,3))*(1-.52*d)
   c.fillStyle='#261f1291'
   c.beginPath();c.ellipse(x+h*.23,y,h*.61,h*.15,.18,0,Math.PI*2);c.fill()
   for(let j=0;j<12;j++){
    const side=r(i,j+7)-.5,u=x+side*h*1.18,v=y-h*(.32+.68*r(i,30+j))
    c.fillStyle=palette[Math.floor(clamp(1.7+3*r(i,58+j)-side*3,0,4))]
    c.beginPath();c.moveTo(x-1,y);c.quadraticCurveTo(x+side*h*.35,v,u,v+3)
    c.quadraticCurveTo(x+side*h*.43,v+4,x+1,y);c.fill()
    if(j===3&&dry)c.fillRect(u,v,1.2,4)
   }
  }
  const material={image,name:'tussock-'+index}
  tussocks.set(index,material)
  return material
 }
 function savanna(objects,project,K,mesh,x,y,kind){
  const dry=kind==='d'||kind==='c'||kind==='s'
  for(let i=0;i<7;i++){
   const dx=rand(x,y,2021+i)-.5,dy=rand(x,y,2061+i)-.5
   if(CROPS[kind]&&Math.hypot(dx,dy)<.39)continue
   const a=x+shift(y)+.5+dx,b=y+.5+dy
   const density=noise(a,b,.68,124)+.42*noise(a,b,.19,125)
   if(density<-.14||world.coast(a,b)<.27||world.field(a,b,'scree')>.46)continue
   const [u,v]=project(a,b)
   const variant=(dry?0:4)+Math.floor(4*rand(x,y,2121+i))
   const radius=5+Math.round(4*clamp(.54+density))
   objects.push({id:-2,kind:'understory',cell:[x,y],material:tussock(variant),u,v,
    A:radius,D:radius,B:-radius*.69*K,E:radius*.69*K,layer:-.13,variant,
    light:Math.round(lightAt(mesh,a,b)*8)/8})
  }
 }
 function addGround(objects,project,K,mesh){
  for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++){
   const kind=grid.cells[y][x],design=GROUND_ART[kind]
   const region=art.themes?.[province(x,y)]??art.theme
   const central=region==='central'
   if(central&&'dcs.u'.includes(kind))savanna(objects,project,K,mesh,x,y,kind)
   if((region==='south'&&kind==='F')||['c','t','i'].includes(kind)||(central&&['F','u','.','h'].includes(kind)&&art.tribes?.[province(x,y)]!=='pueblo'))
    understory(objects,project,K,mesh,x,y,kind)
   if(kind==='F'){
    const id=province(x,y),theme=LAND_THEMES[art.themes?.[id]??art.theme]
    if(theme?.understory&&!theme.forests?.[art.tribes?.[id]])fringe(objects,project,mesh,x,y,theme)
   }
   if(!design)continue
   const n=Math.floor(rand(x,y,913)*65536)
   const material=pick(design.sets[n%design.sets.length],n)
   if(!material)continue
   // Expand inside a patch, contract on shores and mixed edges.
   const adjacent=neighbors(x,y).filter(([a,b])=>grid.cells[b]?.[a]===kind).length
   const radius=S*(.62+.068*adjacent)
   const [u,v]=project(x+shift(y)+.5+.13*(rand(x,y,53)-.5),y+.5+.13*(rand(x,y,54)-.5))
   objects.push({id:-2,kind:'ground',groundPatch:true,material,tint:design.tint,
    cell:[x,y],u,v,A:radius,D:radius,B:-radius*K,E:radius*K,
    light:lightAt(mesh,x+shift(y)+.5,y+.5),variant:n%4,layer:0})
  }
 }
 // Lake edges are decorative, like the canals on the city sprite. They follow
 // the live settlement and do not contribute to road obstacles or navigable sea.
 function lake(site,K){
  if(!LAKE_TOWNS.has(site.sprite.name))return null
  const a=site.w*.94,b=site.w*.693*K
  return {id:-2,kind:'lake',foliage:[0,1,2,3].map(n=>thicket(n*3)),palms:[thicket(7),thicket(1)],reeds:sprites['flora-reed'],grove:sprites['flora-grove'],cell:site.cell,u:site.u,v:site.v-site.w*.302*K,
   A:a,D:a,B:-b,E:b,material:sprites['tex-shoal'],variant:0,light:Math.max(1,site.light),layer:.1}
 }
 // Bake soft habitat weights once per installation, in unprojected mesh space.
 // Channel zero is the original coastline hardness. The other three are cosmetic.
 function surface(mesh){
  const {hardnessMap,cols}=mesh
  const buffer=new Uint8Array(hardnessMap.length*4)
  for(let k=0;k<hardnessMap.length;k++)buffer[4*k]=hardnessMap[k]
  const rows=hardnessMap.length/cols
  const step=1/(mesh.verts[10]-mesh.verts[0])
  for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++){
   const kind=grid.cells[y][x],id=province(x,y)
   const theme=art.themes?.[id]??art.theme
   const channel=kind==='d'?1:kind==='n'?2:theme==='north'&&kind==='r'?3:0
   if(!channel)continue
   const u=(x+shift(y)+2.5)*step,v=(y+2.5)*step
   const reach=step*(channel===1?1.55:1.17)
   for(let j=Math.max(0,Math.floor(v-reach));j<rows&&j<=v+reach;j++){
    for(let i=Math.max(0,Math.floor(u-reach));i<cols&&i<=u+reach;i++){
     const k=(j*cols+i)*4+channel
     const weight=smooth(clamp((1-Math.hypot(i-u,j-v)/reach)*1.52))
     buffer[k]+=Math.round((255-buffer[k])*weight)
     if(channel===3&&buffer[k]===1)buffer[k]=0 // reserved below, outside the visible prairie ramp
    }
   }
  }
  // On a purely tropical map there is no snow or northern prairie.
  // Reserve one prairie byte value to identify a moisture sample in the snow slot.
  if(art.theme==='central'&&!Object.values(art.themes||{}).some(t=>t!=='central')&&!grid.cells.some(row=>row.includes('n'))){
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=i/step-2,y=j/step-2,k=4*(j*cols+i)
    const humidity=.53+.57*noise(x,y,2.7,311)+.22*noise(x,y,.77,312)-.61*buffer[k+1]/255
    buffer[k+2]=Math.round(255*clamp(humidity))
    buffer[k+3]=1
   }
  }
  return buffer
 }
 // Feather only the uphill edges. Neighbour centres use the staggered grid
 // and the same height projection as the parcels and mountain anchors.
 function plot(kind,o,u,v,project){
  const bed=planting(kind,o,u,v,project)
  if(!bed.material||!CROPS[kind])return bed
  const L=grid.cellSize??128,X=o.x/L,Y=o.y/L-o.scale*.246
  const span=(o.axes[0]+o.axes[2])*o.scale
  // Follow the height mesh along the bed. Limit displacement to the tile
  // padding and damp it beside cliffs, where a field must not fold over.
  const curve=[],center=noise(X,Y,.43,849)
  for(let k=-6;k<=6;k++){
   const a=X+span*k/12
   const delta=project(a,Y)[1]-v
   const ripple=noise(a,Y,.43,849)-center
   curve.push(Math.round(16*Math.tanh((delta*1.85+ripple*2.8)/4)))
  }
  // Limit drift near the coast at the margin and let adjacent plots bend together.
  const [i,j]=o.cell,id=province(i,j)
  const theme=LAND_THEMES[art.themes?.[id]??art.theme]
  if(!theme?.understory)return {...bed,curve}
  let dx=0,dy=0
  for(const [a,b] of neighbors(i,j)){
   if(grid.cells[b]?.[a]!=='F')continue
   const x=a+shift(b)+.5,y=b+.5
   const weight=smooth(clamp((1.24-Math.hypot(X-x,Y-y))/.86))
   const bend=weight*(.076+.126*noise((X+x)/2,(Y+y)/2,1.14,867))
   dx+=(X-x)*bend;dy+=(Y-y)*bend
  }
  if(!dx&&!dy)return {...bed,curve}
  const limit=neighbors(i,j).some(([a,b])=>grid.cells[b]?.[a]==='~') ? .027 : .105
  const [left,top]=project(X+clamp(dx,-limit,limit),Y+clamp(dy,-limit,limit))
  if(bed.slopes)bed.slopes=bed.slopes.map(([a,b,r])=>[a+u-left,b+v-top,r])
  return {...bed,curve,u:left,v:top}
 }
 function planting(kind,o,u,v,project){
  const [x,y]=o.cell
  const theme=LAND_THEMES[art.themes?.[province(x,y)]??art.theme]
  if(!CROPS[kind])return {}
  const margin=smooth(clamp(Math.abs(noise(u/S,v/S,1.14,942))*2.4))
  const nearLake=lakeSeats.some(t=>Math.hypot(t.x-x,t.y-y)<2.1)
  const bed={material:sprites['flora-'+CROPS[kind]],crop:kind,
   growth:Math.round((nearLake?3:5)+4*margin),plantSeed:Math.floor(rand(Math.round(u),Math.round(v),357)*65536)}
  if(!theme)return bed
  const slopes=[]
  for(const [i,j] of neighbors(x,y)){
   const c=grid.cells[j]?.[i]
   if(c!=='M'&&c!=='b')continue
   const [a,b]=project(i+shift(j)+.5,j+.5)
   const d=Math.hypot(a-u,b-v)
   if(d>1.38*S)continue
   slopes.push([Math.round(a-u),Math.round(b-v),S*(c==='M'?.76:.55)])
  }
  return {...bed,slopes}
 }
 return {nature,site,lake,addGround,surface,plot}
}
