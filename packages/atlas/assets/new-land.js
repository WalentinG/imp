'use strict';
// Design catalogue. A theme changes the skin of an existing object, never its position.
// Province overrides let multiple continents share a single grid.
const LAND_THEMES={
 north:{peakWidth:.81,mountain:'granite',forest:'woods',forests:{huron:'taiga',sioux:'taiga'}},
 central:{peakWidth:.73,mountain:'red',forest:'jungle',understory:'palm',scrub:'thorn'},
 south:{peakWidth:.79,mountain:'andes',forest:'jungle',understory:'palm'}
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
 const art=grid.art||{}, {rand}=randomField(grid.seed)
 const province=(x,y)=>provinceNumber(grid.provinces?.[y]?.[x])
 const pick=(set,n)=>set&&sprites['nw-'+set+'-'+(1+(n&1))]
 function nature(o,original){
  const [x,y]=o.cell,id=province(x,y)
  const theme=LAND_THEMES[art.themes?.[id]??art.theme]
  if(!theme)return {sprite:original}
  const tribe=art.tribes?.[id]
  const n=Math.round(o.x*13+o.y*7)+o.variant
  let set
  switch(o.kind){
   case 'peak':set=theme.mountain;break
   case 'rock':case 'spur':case 'saddle':case 'ridge':set=theme.mountain+'-hill';break
   case 'tree':
    set=theme.forests?.[tribe]||theme.forest
    if(theme.understory&&o.scale<.6)set=theme.understory
    break
   case 'shrub':case 'scrub':set=theme.scrub;break
  }
  const sprite=pick(set,n)||original
  if(o.kind==='peak'&&sprite!==original)return {sprite,w:o.scale*S*(theme.peakWidth??1),h:o.ratio/(theme.peakWidth??1)}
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
 function addGround(objects,project,K,mesh){
  for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++){
   const kind=grid.cells[y][x],design=GROUND_ART[kind]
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
 return {nature,site,addGround,crop:(kind,n)=>pick(CROPS[kind],n)}
}
