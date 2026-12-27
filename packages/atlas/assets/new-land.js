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
const CROPS={u:'cane',t:'tobacco',c:'cotton',i:'spice'}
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
   const t=smooth(clamp((p[i+1]-78)/94))*clamp((p[i]-p[i+2])/64)
   p[i]+=96*t;p[i+1]-=62*t;p[i+2]+=8*t
  }
  ctx.putImageData(frame,0,0)
  const result={...base,name,image}
  crowns.set(name,result)
  return result
 }
 function crown(base,pose,palm){
  if(!pose)return base
  const name=base.name+'-pose'+pose
  if(crowns.has(name))return crowns.get(name)
  const image=document.createElement('canvas'),src=base.image
  image.width=src.width;image.height=src.height
  const ctx=image.getContext('2d'),x=image.width*base.anchor[0],y=image.height*base.anchor[1]
  ctx.translate(x,y)
  ctx.transform(pose%2 ? -.92 : .92,0,(pose===1?-1:1)*(palm ? .083 : .048),1,0,0)
  ctx.drawImage(src,-x,-y)
  const result={...base,name,image}
  crowns.set(name,result)
  return result
 }
 function variedCrown(set,n,u,v,palm,closed){
  const i=Math.floor(u*2),j=Math.floor(v*2),key=i+','+j
  const count=palm||(!closed&&set==='jungle')?2:4
  let best,score=Infinity
  for(let q=0;q<count*3;q++){
   const k=(n+q)%(count*3),pose=Math.floor(k/count)
   const base=closed?sprites['nw-jungle-'+(3+k%4)]:pick(set,k%count)
   if(!base)continue
   let cost=0
   for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    const near=stands.get(a+','+b)
    if(!near)continue
    for(const t of near)if(t.base===base){
     const d=(t.u-u)**2+(t.v-v)**2
     if(d<.25)cost+=(.25-d)*(t.pose===pose?5:1)
    }
   }
   if(cost<score){best={base,pose,u,v};score=cost}
   if(!cost)break
  }
  if(!best)return
  if(!stands.has(key))stands.set(key,[])
  stands.get(key).push(best)
  return crown(best.base,best.pose,palm)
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
  const clearing=smooth(clamp((noise(u,v,1.08,865)+.32*noise(u,v,.49,866)-.26)*1.8))
  const palm=clearing<.6&&o.scale<.74&&roll<(.035+.56*grove)
  const vigor=clamp(.24+.66*cover+.35*noise(u,v,.84,739)-.55*slope)
  const width=palm?1.18+.78*grove+.24*vigor:
   andes?1.02+.39*vigor:1.03+.46*vigor
  // The first two jungle images have tall, open trunks. Reserve them for margins.
  // Lowland rainforest overlaps the Andean canopy away from rocky slopes.
  const lowland=andes&&slope<.13&&noise(u,v,1.68,845)+.5*grove>.39
  const set=palm?theme.understory:andes&&!lowland?'yunga':'jungle'
  const closed=set==='jungle'&&(cover>.48||n%5!==0)
  let sprite=variedCrown(set,n,u,v,palm,closed)
  if(!sprite)return {sprite:original}
  if(!palm&&o.scale<.78&&noise(u,v,.74,868)>.46&&n%3!==0)sprite=bloom(sprite)
  const rim=1-.32*smooth(clamp(shore*2.2))-.13*(1-cover)
  const height=palm ? .91+.36*rand(Math.round(o.x),Math.round(o.y),846):.86+.21*vigor+.13*noise(u,v,.54,850)
  return {sprite,h:o.ratio*height*(1-.32*clearing),w:S*rim*(1-(o.scale>.7 ? .37 : .25)*clearing)*Math.min(palm?1.18:1.39,o.scale*width)}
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
    const material=theme.foothills?pick('yunga',variant):pick('jungle',2+variant)
    if(!material)continue
    const [u,v]=project(a,b),radius=S*(.084+.18*vigor+.07*edge)
    objects.push({id:-2,kind:'fringe',cell:[x,y],u,v,material,stand:'fringe',
     A:radius,D:radius,B:-radius*.69,E:radius*.69,
     light:lightAt(mesh,a,b),variant,layer:.05})
   }
  }
 }
 function addGround(objects,project,K,mesh){
  for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++){
   const kind=grid.cells[y][x],design=GROUND_ART[kind]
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
  return {id:-2,kind:'lake',cell:site.cell,u:site.u,v:site.v-site.w*.32*K,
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
  // Group the five cane textures by local growing conditions.
  if(theme===LAND_THEMES.central&&kind==='u'){
   const lush=noise(u/S,v/S,1.7,852)+.29*noise(u/S,v/S,.52,853)
   const n=lush<-.38?Math.abs(o.variant)%2:2+Math.floor(rand(x,y,913+o.variant)*3)
   return {material:pick('cane',n)}
  }
  if(theme?.fields?.[kind]){
   const set=theme.fields[kind]
   return {material:pick(set,o.variant+3*x+y),stand:set}
  }
  if(kind!=='c'||!theme?.cotton)return {material:pick(CROPS[kind],o.variant)}
  const slopes=[]
  for(const [i,j] of neighbors(x,y)){
   const c=grid.cells[j]?.[i]
   if(c!=='M'&&c!=='b')continue
   const [a,b]=project(i+shift(j)+.5,j+.5)
   const d=Math.hypot(a-u,b-v)
   if(d>1.38*S)continue
   slopes.push([Math.round(a-u),Math.round(b-v),S*(c==='M'?.76:.55)])
  }
  const n=Math.floor(rand(x,y,o.variant+513)*4)
  return {material:pick(theme.cotton,n),slopes}
 }
 return {nature,site,lake,addGround,surface,plot}
}
