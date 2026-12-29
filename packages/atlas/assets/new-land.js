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
 // Reuse silhouettes across groves. The shear pivots at the trunk, so the
 // anchor used for road clearance and the base of the shadow stay together.
 const palms=['pair','palm'].map((key,i)=>({...sprites['nw-palm-'+(i+1)],name:'flora-'+key,image:sprites['flora-'+key].image,anchor:[i ? .32 : .5,.97]}))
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
   const flowers=smooth(clamp(.45+1.7*leafField.noise((i/4)%image.width,Math.floor(i/(4*image.width)),22,812)))
   const t=flowers*smooth(clamp((p[i+1]-78)/94))*clamp((p[i]-p[i+2])/64)
   p[i]+=87*t;p[i+1]-=44*t;p[i+2]+=8*t
  }
  ctx.putImageData(frame,0,0)
  const result={...base,name,image}
  crowns.set(name,result)
  return result
 }
 function frond(c,index,x,y,h){
  const w=h*208/232
  c.drawImage(sprites['flora-fronds'].image,index%4*208,Math.floor(index/4)*232,208,232,x-w/2,y-h*184/232,w,h)
 }
 // Open a shaded gap below the upper branches. The lower storey remains
 // continuous behind the exposed trunks, even on isolated forest cells.
 function upper(index,palm){
  const name=(palm?'palm-':'upper-')+index
  if(crowns.has(name))return crowns.get(name)
  const base=foliage(index),image=document.createElement('canvas')
  image.width=208;image.height=232
  const c=image.getContext('2d'),r=k=>leafField.rand(index,k,437)
  c.imageSmoothingQuality='high'
  const floor=112+43*r(17)
  c.drawImage(base.image,0,219-floor,208,floor)
  const shadow=c.createRadialGradient(104,138,5,104,138,78)
  shadow.addColorStop(0,'#061306db');shadow.addColorStop(1,'#08150700')
  c.fillStyle=shadow;c.fillRect(0,55,208,166)
  if(palm){
   // A younger palm leans out from under some of the large crowns.
   if(index%3===0)frond(c,(index+7)%16,44+117*r(8),177,87+48*r(9))
   frond(c,index,104,184,232)
  }else{
   // Stand-alone upper storey, registered over the shaded woodland floor.
   c.drawImage(sprites['flora-trees'].image,index%6*208,Math.floor(index/6)*232,208,232,0,0,208,232)
  }
  const low=foliage((index+14)%36)
  c.drawImage(low.image,9+74*r(7),144+16*r(19),110,66)
  if(index%3!==1)c.drawImage(sprites['flora-scrub'].image,42+61*r(18),144,77,56)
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
   const lit=(.84-.13*bright+.18*n)*(1-.34*depth)
   p[i]=p[i]*lit*(1.06+.10*warm)
   p[i+1]=p[i+1]*lit*(.94+.054*warm)
   p[i+2]=p[i+2]*lit+depth*6+5-3*warm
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
  return smooth(clamp((gap-.07)*1.7))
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
  const grove=smooth(clamp(.34+.96*patch+shore*.8-slope*1.8-(andes ? .13 : 0)))
  const roll=rand(Math.round(o.x),Math.round(o.y),741)
  // A continuous canopy shared across cell edges, with low brush in openings.
  const clearing=opening(u,v)
  const tall=rand(Math.round(o.x),Math.round(o.y),743)>.09+.56*clearing+.24*slope
  const palm=tall&&o.scale<.98&&roll<(.22+.29*grove)
  const vigor=clamp(.24+.66*cover+.35*noise(u,v,.84,739)-.55*slope)
  // Use a slowly varying crown height and exposure in world space.
  // The local light is shared across individual tree and province boundaries.
  const ridge=noise(u,v,1.18,294)+.35*noise(u,v,.47,295)
  const width=palm ? 1.04+.16*grove+.12*vigor:1.06+.17*vigor+.14*ridge
  let sprite=variedCrown(n,u,v,palm,tall)
  if(!sprite)return {sprite:original}
  if(tall&&!palm&&noise(u,v,.74,868)>.23&&roll>.71)sprite=bloom(sprite)
  const rim=1-.32*smooth(clamp(shore*2.2))-.21*(1-cover)-.14*slope
  const height=palm ? 1.06+.18*rand(Math.round(o.x),Math.round(o.y),846):.77+.18*vigor+.14*ridge
  return {sprite,h:o.ratio*height*(palm?1.04:1)*(tall?1-.14*clearing:1.03),w:S*rim*(tall?1-.23*clearing:.79-.25*clearing)*Math.min(palm?1.24:1.34,o.scale*width)}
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
   const valley=theme===LAND_THEMES.central&&neighbors(x,y).some(([i,j])=>'Fu'.includes(grid.cells[j]?.[i]))
   return {sprite,w:o.scale*S*width,h:o.ratio*height/width,foothills:valley}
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
  shade.addColorStop(0,'#162509ed');shade.addColorStop(.57,'#353b0ba0');shade.addColorStop(1,'#49501a00')
  c.fillStyle=shade;c.fillRect(-128,-128,256,256)
  for(let i=0;i<480;i++){
   const a=r(i,1)*6.28,d=112*Math.sqrt(r(i,2))
   c.globalAlpha=clamp((117-d)/45)
   c.fillStyle=['#8c842f','#343908','#c79d4b','#5a5a18'][i%4]
   c.fillRect(d*Math.cos(a),d*Math.sin(a),1+5*r(i,3),1+3*r(i,4))
  }
  for(let i=0;i<32;i++){
   const y=i*5.5-83,x=(r(i,5)-.5)*184
   const f=clamp(1-Math.hypot(x,y)/112)
   if(f<.08)continue
   const w=(24+87*r(i,7))*(.42+f),h=w*(.49+.4*r(i,8))
   c.globalAlpha=.86*smooth(clamp(f*1.95))
   const s=i%4===0?sprites['flora-scrub']:foliage((i*7+seed*13)%36)
   c.drawImage(s.image,x-w*.5,y-h*.68,w,h)
  }
  c.globalAlpha=1
  if(seed===7||seed===1||seed===10){
   const tree=palms[seed===7?0:1]
   const h=128+34*r(0,23)
   c.drawImage(tree.image,-h*tree.anchor[0]*.81,48-h,h*.81,h)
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
   const cover=noise(a,b,.77,913)+.45*noise(a,b,.31,997)
   const terrace=kind==='c'||kind==='t'||kind==='i'
   const gap=kind==='F'?opening(a,b):0
   const threshold=terrace ? .02 : kind==='F' ? -.85+1.08*gap : kind==='u' ? -.48 : -.5
   if(cover<threshold)continue
   const shore=world.coast(a,b)
   if(shore<.16)continue
   const size=(terrace ? .22 : kind==='F' ? .46-.15*gap : .43)+.13*cover+.13*rand(x,y,950+i)
   const radius=Math.round(S*Math.min(size,shore*.7)/2)*2
   const [u,v]=project(a,b)
   const hedge=kind==='u'&&Math.abs(noise(a,b,1.14,942))<.155
   const variant=terrace||shore<.4 ? 3*Math.floor(rand(x,y,970+i)*4) : hedge&&i%5===0?7:Math.floor(rand(x,y,970+i)*12)
   objects.push({id:-2,kind:'understory',material:thicket(variant),cell:[x,y],u,v,
    A:radius,D:radius,B:-radius*.72*K,E:radius*.72*K,
    light:Math.round(lightAt(mesh,a,b)*10)/10,variant,layer:hedge ? .035 : -.1})
  }
 }
 function addGround(objects,project,K,mesh){
  for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++){
   const kind=grid.cells[y][x],design=GROUND_ART[kind]
   const region=art.themes?.[province(x,y)]??art.theme
   const central=region==='central'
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
  const a=site.w*.91,b=site.w*.665*K
  return {id:-2,kind:'lake',foliage:[0,1,2,3].map(n=>thicket(n*3)),palms:[thicket(7),thicket(1)],reeds:sprites['flora-reed'],grove:sprites['flora-grove'],cell:site.cell,u:site.u,v:site.v-site.w*.32*K,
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
    }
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
  if(kind!=='c'||!theme?.cotton)return bed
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
